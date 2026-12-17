// Exercise the actual nightly checkout and publication methods against disposable workspaces.
import org.codehaus.groovy.control.SourceUnit
import java.nio.file.Files

File repo = new File(args ? args[0] : '.')
String sourceText = new File(repo, 'Jenkinsfile_nightly').text
List<String> lines = sourceText.readLines()
def source = SourceUnit.create('Jenkinsfile_nightly', sourceText)
source.parse(); source.completePhase(); source.nextPhase(); source.convert()
String methods = source.AST.methods.findAll {
    it.name in ['performArtifactOperations', 'archiveNightlyWeightArtifacts', 'archiveArtifact']
}.collect { method -> lines.subList(method.lineNumber - 1, method.lastLineNumber).join('\n') }.join('\n')

String root = 'cypress/parallel/weights'
String stage = "${root}/pipeline"
Map files = [smoke: 'smoke-parallel-weights.json', functional: 'functional-parallel-weights.json', component: 'component-parallel-weights.json']
List reports = ['cypress/reports/smokeXmlReport.html', 'cypress/reports/functionalXmlReport.html']
def cases = [
    [name: 'cold tagged run', generated: [functional: 'new'], expected: [functional: 'new']],
    [name: 'smoke only', generated: [smoke: 'new'], expected: [smoke: 'new']],
    [name: 'neither file'],
    [name: 'both regenerated', previous: [smoke: 'old', functional: 'old'], generated: [smoke: 'one', functional: 'two'], expected: [smoke: 'one', functional: 'two']],
    [name: 'carry last successful smoke cache', previous: [smoke: 'seed', component: 'component seed'], generated: [functional: 'new'], expected: [smoke: 'seed', functional: 'new']],
    [name: 'stale workspace', stale: true],
    [name: 'restore error', restoreError: true],
    [name: 'copy error', error: 'copy'],
    [name: 'archive error', generated: [functional: 'new'], error: 'archive'],
]
for (Map item in cases) {
    File workspace = Files.createTempDirectory('rm-nightly-weights-').toFile()
    try {
        def local = { name -> new File(workspace, name as String) }
        def write = { name, body -> File file = local(name); file.parentFile.mkdirs(); file.text = body }
        Map archived = [:]
        def binding = new Binding([
            script: { closure -> closure() },
            fileExists: { name -> local(name).exists() }, lastSuccessful: { 'last successful' },
            copyArtifacts: { opts ->
                assert opts.projectName == 'HMCTS_Nightly/opal-rm-frontend/master' && opts.selector == 'last successful'
                assert opts.optional && opts.filter == '**/cypress/parallel/weights/pipeline/*'
                if (item.restoreError) throw new IOException('restore failure')
                item.previous?.each { suite, value -> write("${stage}/${files[suite]}", value) }
            },
            archiveArtifacts: { opts ->
                File file = local(opts.artifacts)
                if (item.error == 'archive' && file.name == files.functional) throw new IOException('archive failure')
                if (file.exists()) archived[opts.artifacts.toString()] = file.text
                else assert opts.allowEmptyArchive
            },
            sh: { command ->
                def proc = new ProcessBuilder('sh', '-ec', command.toString()).directory(workspace).redirectErrorStream(true).start()
                String output = proc.inputStream.text
                if (proc.waitFor() != 0) throw new IOException(output)
            },
        ])
        def pipeline = new GroovyShell(binding).evaluate(methods + '\nreturn this')
        if (item.stale) {
            files.each { suite, file -> write("${root}/${file}", 'stale'); write("${stage}/${file}", 'stale') }
            reports.each { write(it, 'stale') }
        }
        write("${root}/unrelated.json", 'untouched')
        if (item.restoreError) {
            IOException failure
            try { pipeline.performArtifactOperations() } catch (IOException e) { failure = e }
            assert failure?.message == 'restore failure'
            println "PASS ${item.name}"
            continue
        }
        pipeline.performArtifactOperations()
        files.each { suite, file ->
            File restored = local("${root}/${file}")
            assert (restored.exists() ? restored.text : null) == item.previous?.get(suite) : item.name
        }
        item.generated?.each { suite, value -> write("${root}/${files[suite]}", value) }
        if (!item.stale) reports.each { write(it, 'current report') }
        if (item.error == 'copy') local("${root}/${files.smoke}").mkdirs()
        if (item.error) {
            IOException failure
            try { pipeline.archiveNightlyWeightArtifacts() } catch (IOException e) { failure = e }
            assert failure : item.name
        } else {
            pipeline.archiveNightlyWeightArtifacts()
            Map expected = [:]
            item.expected?.each { suite, value -> expected["${stage}/${files[suite]}".toString()] = value }
            if (!item.stale) reports.each { expected[it] = 'current report' }
            assert archived == expected : "${item.name}: ${archived}"
        }
        assert local("${root}/unrelated.json").text == 'untouched'
        println "PASS ${item.name}"
    } finally { workspace.deleteDir() }
}
println "${cases.size()} nightly weight scenarios passed"
