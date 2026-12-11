// Run the real nightly entry point with a stubbed pipeline and GitHub request.
import groovy.json.JsonSlurper

File repo = new File(args ? args[0] : '.')
def loader = new GroovyClassLoader(this.class.classLoader)
loader.parseClass('@interface Library { String value() }')
loader.parseClass('package uk.gov.hmcts.contino; class YarnBuilder { YarnBuilder(script) {} }')
Class nightly = loader.parseClass(new File(repo, 'Jenkinsfile_nightly'))
String job = 'HMCTS_Nightly/opal-rm-frontend/master'
String url = 'https://sds-build.hmcts.net/job/HMCTS_Nightly/job/opal-rm-frontend/job/master/42/'
long durationMs = 68123L
def failed = new IOException('suite failed')
def aborted = new InterruptedException('pipeline cancelled')
def httpFailure = new IOException('request failed')
def httpAbort = new InterruptedException('delivery cancelled')
def cases = [
    [name: 'success', expected: 'SUCCESS'],
    [name: 'recorded failure', state: 'FAILURE', expected: 'FAILURE'],
    [name: 'unstable', state: 'UNSTABLE', expected: 'UNSTABLE'],
    [name: 'error before Jenkins records result', pipelineError: failed, expected: 'FAILURE'],
    [name: 'aborted', pipelineError: aborted, expected: 'ABORTED'],
    [name: 'HTTP failure', requestError: httpFailure, expected: 'SUCCESS'],
    [name: 'HTTP failure during pipeline failure', pipelineError: failed, requestError: httpFailure, expected: 'FAILURE'],
    [name: 'user abort during delivery', requestError: httpAbort, expected: 'SUCCESS', thrown: httpAbort],
    [name: 'user abort during failure delivery', pipelineError: failed, requestError: httpAbort, expected: 'FAILURE'],
    [name: 'no credentials', noCredentials: true],
    [name: 'another nightly branch', job: 'HMCTS_Nightly/opal-rm-frontend/PR-123'],
    [name: 'regular master', job: 'HMCTS/opal-rm-frontend/master'],
]

cases.each { item ->
    def calls = []
    int runs = 0
    def env = [JOB_NAME: item.job ?: job, BUILD_URL: url, GIT_COMMIT: 'a' * 40,
               GIT_CREDENTIALS_ID: item.noCredentials ? null : 'fixture-id']
    def binding = new Binding([
        env: env, currentBuild: [currentResult: item.state ?: 'SUCCESS', duration: durationMs], echo: { message -> },
        withNightlyPipeline: { type, product, component, Closure configure ->
            assert [type, product, component] == ['angular', 'opal', 'rm-frontend']
            runs++
            if (item.pipelineError) throw item.pipelineError
        },
        httpRequest: { request ->
            calls << request
            if (item.requestError) throw item.requestError
        },
    ])
    ['properties', 'pipelineTriggers', 'cron', 'copyArtifactPermission', 'parameters', 'booleanParam',
     'string', 'choice'].each { binding.setVariable(it, { value -> value }) }
    def pipeline = nightly.newInstance()
    pipeline.binding = binding
    Exception thrown
    try { pipeline.run() } catch (Exception error) { thrown = error }
    assert thrown == (item.pipelineError ?: item.thrown) : item.name
    assert runs == 1 : item.name
    assert calls.size() == (item.expected ? 1 : 0) : item.name
    if (item.expected) {
        def request = calls.first()
        assert request.url == 'https://api.github.com/repos/hmcts/opal-rm-frontend/dispatches'
        assert request.authentication == env.GIT_CREDENTIALS_ID
        assert request.httpMode == 'POST' && request.contentType == 'APPLICATION_JSON'
        assert request.validResponseCodes == '204' && request.quiet && request.timeout == 15
        assert new JsonSlurper().parseText(request.requestBody) == [
            event_type: 'opal-nightly-build',
            client_payload: [result: item.expected, build_url: url, sha: env.GIT_COMMIT, duration_ms: durationMs],
        ]
    }
    println "PASS ${item.name}"
}
println "${cases.size()} nightly Teams dispatch scenarios passed"
