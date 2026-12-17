// Check the requested vault names and environment bindings without opening the vault.
File repo = new File(args ? args[0] : '.')
def loader = new GroovyClassLoader(this.class.classLoader)
loader.parseClass('@interface Library { String value() }')
loader.parseClass('package uk.gov.hmcts.contino; class YarnBuilder { YarnBuilder(script) {} }')
def pipeline = loader.parseClass(new File(repo, 'Jenkinsfile_nightly')).newInstance()

Map required = [
    'jira-auth-token': 'JIRA_AUTH_TOKEN',
    'jira-account-id': 'JIRA_ACCOUNT_ID',
    'jira-zephyr-account-email': 'JIRA_ACCOUNT_EMAIL',
    'zephyr-access-key': 'ZEPHYR_ACCESS_KEY',
    'zephyr-secret-key': 'ZEPHYR_SECRET_KEY',
    'zephyr-account-id': 'ZEPHYR_ACCOUNT_ID',
]

[false, true].each { uatEnabled ->
    pipeline.binding = new Binding(params: [RunUatTech: uatEnabled])
    def entries = pipeline.nightlySecrets()['opal-${env}']
    def bindings = entries.collectEntries { [(it.name): it.envVariable] }
    assert required.every { name, variable -> bindings[name] == variable }
    assert entries.count { it.envVariable == 'JIRA_AUTH_TOKEN' } == 1
    assert bindings['OpalTestUserEmail'] == 'OPAL_TEST_USER_EMAIL'
    assert bindings['OpalTestUserPassword'] == 'OPAL_TEST_USER_PASSWORD'
    assert bindings['launch-darkly-api-token'] == (uatEnabled ? 'LD_API_TOKEN' : null)
    println "PASS Cloud credential bindings with RunUatTech=${uatEnabled}"
}
