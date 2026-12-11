"""Exercise the RM master and nightly reporters with offline GitHub and Teams fixtures."""

import importlib
import io
import json
import os
import subprocess
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch


sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bin" / "ci"))
master = importlib.import_module("teams-master-alert")
nightly = importlib.import_module("teams-nightly-alert")
teams_card = importlib.import_module("teams_card")

SHA = "a" * 40
PREVIOUS_SHA = "b" * 40
MASTER_JOB = "https://sds-build.hmcts.net/job/HMCTS/job/opal-rm-frontend/job/master/"
NIGHTLY_JOB = "https://sds-build.hmcts.net/job/HMCTS_Nightly/job/opal-rm-frontend/job/master/"
COMMIT = f"https://github.com/hmcts/opal-rm-frontend/commit/{SHA}"


def status(number, state):
    return {
        "id": number,
        "context": "continuous-integration/jenkins/branch",
        "creator": {"login": "hmcts-jenkins-cnp[bot]"},
        "target_url": f"{MASTER_JOB}{number}/display/redirect",
        "state": state,
    }


class MasterReportTest(unittest.TestCase):
    def setUp(self):
        self.current = status(2, "success")
        self.previous = status(1, "success")
        self.history = {SHA: [self.current], PREVIOUS_SHA: [self.previous]}
        self.env = {
            "STATUS_ID": "2", "STATUS_URL": self.current["target_url"], "STATUS_SHA": SHA,
            "ALERTS_WEBHOOK_URL": "alerts", "BUILDS_WEBHOOK_URL": "builds",
        }
        self.send = self.enter_mock(patch.object(master, "send_card"))
        self.api = self.enter_mock(patch.object(master, "api", side_effect=self.github))

    def enter_mock(self, patcher):
        self.addCleanup(patcher.stop)
        return patcher.start()

    def github(self, path):
        commits = "repos/hmcts/opal-rm-frontend/commits/"
        responses = {
            commits + "master": {"sha": SHA, "parents": [{"sha": PREVIOUS_SHA}]},
            commits + SHA: {"sha": SHA, "parents": [{"sha": PREVIOUS_SHA}]},
            commits + PREVIOUS_SHA: {"sha": PREVIOUS_SHA, "parents": []},
            commits + SHA + "/pulls?per_page=100": [],
        }
        for sha, statuses in self.history.items():
            responses[f"{commits}{sha}/statuses?per_page=100"] = statuses
        return responses[path]

    def report(self):
        with patch.dict(os.environ, self.env, clear=True):
            master.main()

    def channels(self):
        return [call.args[1] for call in self.send.call_args_list]

    def test_routine_green_goes_to_builds_only(self):
        self.report()
        self.assertEqual(self.channels(), ["builds"])
        card = self.send.call_args.args[0]
        self.assertIn("RM frontend master", card["body"][0]["items"][0]["text"])
        self.assertEqual({a["url"] for a in card["actions"]}, {MASTER_JOB, MASTER_JOB + "2/", COMMIT})

    def test_report_all_setting_also_sends_routine_green_to_alerts(self):
        self.env["REPORT_ALL_BUILDS"] = "true"
        self.report()
        self.assertCountEqual(self.channels(), ["builds", "alerts"])

    def test_first_failure_same_commit_red_rerun_and_recovery(self):
        for current, previous, rebuild, label in [
            ("failure", "success", False, "FAILURE"),
            ("failure", "failure", True, "NOT FIXED"),
            ("success", "failure", False, "RECOVERED"),
        ]:
            with self.subTest(current=current, previous=previous, rebuild=rebuild):
                self.send.reset_mock()
                self.current["state"], self.previous["state"] = current, previous
                self.history[SHA] = [self.current, self.previous] if rebuild else [self.current]
                self.report()
                self.assertCountEqual(self.channels(), ["builds", "alerts"])
                card = self.send.call_args.args[0]
                self.assertIn(label, card["body"][0]["items"][0]["text"])
                links = {a["url"] for a in card["actions"]}
                self.assertEqual(MASTER_JOB + "2/console" in links, current == "failure")
                self.assertEqual(COMMIT in links, not rebuild)

    def test_wrong_job_has_no_side_effects(self):
        for url in (NIGHTLY_JOB, MASTER_JOB.replace("job/master/", "job/PR-12/"),
                    MASTER_JOB.replace("opal-rm-frontend", "opal-frontend")):
            with self.subTest(url=url):
                self.env["STATUS_URL"] = url + "2/"
                self.report()
                self.api.assert_not_called()
                self.send.assert_not_called()

    def test_pending_or_superseded_status_is_ignored(self):
        self.current["state"] = "pending"
        self.report()
        self.current.update(state="success", id=3)
        self.report()
        self.send.assert_not_called()

    def test_only_the_jenkins_status_creator_can_trigger_a_report(self):
        for creator in ({"login": "other-ci[bot]"}, None):
            with self.subTest(creator=creator):
                self.current["creator"] = creator
                self.report()
                self.send.assert_not_called()

    def test_ignores_other_creators_when_selecting_latest_status_and_history(self):
        # Higher IDs simulate newer updates to the same Jenkins job and build number.
        for sha, original in [(SHA, self.current), (PREVIOUS_SHA, self.previous)]:
            self.history[sha].append({
                **original, "id": original["id"] + 10, "state": "failure",
                "creator": {"login": "other-ci[bot]"},
            })
        self.report()
        self.assertEqual(self.channels(), ["builds"])
        self.assertIn("SUCCESS", self.send.call_args.args[0]["body"][0]["items"][0]["text"])

    def test_green_after_an_aborted_build_alerts_without_claiming_recovery(self):
        self.previous.update(state="error", description="Jenkins build aborted")
        self.report()
        self.assertCountEqual(self.channels(), ["alerts", "builds"])
        card = self.send.call_args.args[0]
        self.assertNotIn("RECOVERED", card["body"][0]["items"][0]["text"])
        self.assertIn("following an aborted build", card["body"][1]["text"])

    def test_recovery_superseded_by_a_newer_result_goes_only_to_builds(self):
        self.previous["state"] = "failure"
        self.history[SHA].append(status(3, "failure"))
        self.report()
        self.assertEqual(self.channels(), ["builds"])
        card = self.send.call_args.args[0]
        self.assertIn("a newer master build has completed", card["body"][1]["text"])
        self.assertNotIn("RECOVERED", card["body"][0]["items"][0]["text"])

    def test_failed_alert_delivery_still_attempts_builds_and_fails_reporting(self):
        self.current["state"] = "failure"
        self.send.side_effect = [subprocess.CalledProcessError(22, "curl"), None]
        with self.assertRaisesRegex(SystemExit, "Alerts"):
            self.report()
        self.assertEqual(self.channels(), ["alerts", "builds"])


class NightlyReportTest(unittest.TestCase):
    def setUp(self):
        self.env = {"BUILD_URL": NIGHTLY_JOB + "17/", "BUILD_SHA": SHA, "NIGHTLY_WEBHOOK_URL": "nightly"}

    def test_completed_results_go_only_to_nightly_with_rm_links(self):
        for result in ("SUCCESS", "FAILURE", "UNSTABLE", "ABORTED", "NOT_BUILT"):
            with self.subTest(result=result), patch.dict(os.environ, {**self.env, "BUILD_RESULT": result}, clear=True), \
                    patch.object(nightly, "send_card") as send:
                nightly.main()
                send.assert_called_once()
                card, channel = send.call_args.args
                self.assertEqual(channel, "nightly")
                heading = card["body"][0]["items"][0]["text"]
                self.assertIn("RM frontend nightly", heading)
                self.assertIn(result, heading)
                links = {NIGHTLY_JOB, NIGHTLY_JOB + "17/", COMMIT}
                if result != "SUCCESS":
                    links.add(NIGHTLY_JOB + "17/console")
                self.assertEqual({a["url"] for a in card["actions"]}, links)

    def test_wrong_job_or_invalid_payload_or_missing_webhook_cannot_post(self):
        for overrides in ({"BUILD_URL": MASTER_JOB + "17/"},
                          {"BUILD_URL": self.env["BUILD_URL"].replace("opal-rm-frontend", "opal-frontend")},
                          {"BUILD_SHA": "invalid"}, {"BUILD_RESULT": "RUNNING"}, {"NIGHTLY_WEBHOOK_URL": ""}):
            with self.subTest(overrides=overrides), patch.dict(
                os.environ, {**self.env, "BUILD_RESULT": "SUCCESS", **overrides}, clear=True
            ), patch.object(nightly, "send_card") as send:
                with self.assertRaises(SystemExit):
                    nightly.main()
                send.assert_not_called()

    def test_webhook_failure_is_reported_without_printing_its_url(self):
        destination = "https://nightly.example.invalid/hook"
        env = {**self.env, "BUILD_RESULT": "FAILURE", "NIGHTLY_WEBHOOK_URL": destination}
        process = subprocess.CompletedProcess([], 22)
        with (patch.dict(os.environ, env, clear=True),
              patch.object(teams_card.subprocess, "run", return_value=process) as curl,
              redirect_stdout(io.StringIO()) as stdout, redirect_stderr(io.StringIO()) as stderr,
              self.assertRaises(SystemExit) as failure):
            nightly.main()
        self.assertNotIn(destination, str(failure.exception))
        self.assertNotIn(destination, str(failure.exception.__context__))
        self.assertNotIn(destination, stdout.getvalue() + stderr.getvalue())
        self.assertIn("22", str(failure.exception))
        args = curl.call_args.args[0]
        envelope = json.loads(args[args.index("--data") + 1])
        self.assertEqual(envelope["attachments"][0]["content"]["type"], "AdaptiveCard")
        self.assertNotIn(destination, " ".join(args))
        self.assertEqual(args[args.index("--config") + 1], "-")
        option, value = curl.call_args.kwargs["input"].strip().split("=", 1)
        self.assertEqual(option.strip(), "url")
        self.assertEqual(json.loads(value), destination)


if __name__ == "__main__":
    unittest.main()
