// A stand-in for the engine in the server's tests: it speaks the same way
// (arguments, stdout, stderr, stdin, exit code) but does no search, so the
// tests are fast and do not need a built engine. What it does is chosen by
// its first argument, which comes before the engine's own (fakeEngine.ts):
//   node fake-engine.mjs quick problem.json --json - ...
import { existsSync, readFileSync } from 'node:fs'

const [mode, ...args] = process.argv.slice(2)
const problem = JSON.parse(readFileSync(args[0], 'utf8'))
const event = (fields) => process.stderr.write(JSON.stringify(fields) + '\n')
// A real result of the contract: the week example (contract/examples/)
const result = JSON.parse(readFileSync(new URL('../../../../../contract/examples/example_week.result.json', import.meta.url), 'utf8'))

switch (mode) {
  case 'echo': // what the engine was given (on stderr too, for the server's tests)
    process.stderr.write(`args ${JSON.stringify(args)}\n`)
    process.stdout.write(
      JSON.stringify({
        args,
        problem,
        cwd: process.cwd(),
        // A hand-made schedule, when the server wrote one (--check, A21)
        ...(existsSync('schedule.json') && { schedule: JSON.parse(readFileSync('schedule.json', 'utf8')) }),
      }),
    )
    break

  case 'quick': // a search that ends by itself
    event({ event: 'start', mode: 'best', shifts: 2, employees: 3 })
    event({ event: 'improved', nodes: 5, ms: 0.1, score: { medium: 0, soft: 4 }, place: 0 })
    process.stderr.write('warning: problem.json: shifts[S2]: no one can work it\n')
    event({ event: 'done', status: 'found', nodes: 9, ms: 0.2, complete: true })
    process.stdout.write(JSON.stringify(result, null, 2) + '\n')
    break

  case 'untilStop': {
    // a search that goes on until "stop" comes on stdin
    event({ event: 'start', mode: 'best', shifts: 2, employees: 3 })
    let nodes = 0
    const timer = setInterval(() => event({ event: 'tick', nodes: (nodes += 1024), ms: nodes / 100 }), 20)
    let input = ''
    const finish = () => {
      clearInterval(timer)
      event({ event: 'done', status: 'found', nodes, ms: nodes / 100, complete: false, stopped: 'request' })
      process.stderr.write(`heard ${JSON.stringify(input)}\n`)
      process.stdout.write(JSON.stringify({ ...result, run: { ...result.run, complete: false, stopped: 'request' } }))
      process.exit(0)
    }
    process.stdin.on('data', (chunk) => {
      input += chunk
      if (input.includes('stop\n')) finish()
    })
    process.stdin.on('end', finish)
    break
  }

  case 'holdsStdin':
    // like the engine on Windows: after the result, it ends only once
    // stdin is closed (its stdin thread holds stdin at exit)
    event({ event: 'start', mode: 'best', shifts: 2, employees: 3 })
    event({ event: 'done', status: 'found', nodes: 9, ms: 0.2, complete: true })
    process.stdout.write(JSON.stringify(result))
    process.stdin.resume()
    process.stdin.on('end', () => process.exit(0))
    break

  case 'checked': // a check (--check): no progress, a result at once
    process.stdout.write(JSON.stringify(result))
    break

  case 'hang': // a check that does not end, until it is killed
    setInterval(() => {}, 1000)
    break

  case 'crash': // something that is not JSON, and an error code
    process.stdout.write('Segmentation fault\n')
    process.stderr.write('fatal: something went wrong\n')
    process.exitCode = 5
    break

  case 'silent': // nothing at all
    process.exitCode = 3
    break
}
