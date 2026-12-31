"""Execute the same downstream package (including proof replay) on four targets."""
import subprocess as sp
import tempfile
from pathlib import Path

import wasmtime as w


def run_wasi(path):
    engine = w.Engine()
    store = w.Store(engine)
    linker = w.Linker(engine)
    linker.define_wasi()
    config = w.WasiConfig()
    log = path.with_suffix('.stdout')
    config.stdout_file = str(log)
    config.inherit_stderr()
    store.set_wasi(config)
    instance = linker.instantiate(store, w.Module.from_file(engine, str(path)))
    try:
        instance.exports(store)['_start'](store)
    except w.ExitTrap as exit_trap:
        if exit_trap.code:
            raise
    return log.read_bytes()


if __name__ == '__main__':
    sample = 'examples/guide'
    expected = sp.check_output(['shiki', 'run', sample, '--frontend', 'stage0'])
    with tempfile.TemporaryDirectory(dir='.') as work:
        for target, suffix in [('js', '.mjs'), ('native', ''), ('wasm', '.wasm')]:
            path = Path(work).resolve() / ('demo' + suffix)
            cmd = ['shiki', 'build', sample, '--target', target, '-o', str(path)]
            if target == 'js':
                cmd.extend(['--frontend', 'stage0'])
            sp.run(cmd, check=True)
            if target == 'wasm':
                result = run_wasi(path)
            else:
                result = sp.check_output(['node', str(path)] if target == 'js' else [str(path)])
            assert result == expected, (target, result, expected)
            print(f"{target} matches interpreter")
