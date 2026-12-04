# Structured actions benchmark

Compare two Benchhand revisions on the same local model. The harness builds
each revision's actual Rust HTTP model adapter, without starting Tauri. It runs
synthetic list → read → finish tasks. The two workspace tools return fixed
fixtures and fixed call IDs; the model never reads real files or invokes other tools.

With Git, Python 3, Cargo and Ollama installed, start Ollama, then create a
fixed-settings model from the 7B Qwen2.5 model. Save this as a `Modelfile`:

```text
FROM qwen2.5:7b
PARAMETER temperature 0
PARAMETER seed 28
PARAMETER num_ctx 2048
PARAMETER num_predict 128
```

```sh
ollama pull qwen2.5:7b
ollama create benchhand-structured-bench -f Modelfile
python scripts/benchmark-structured-actions.py BASELINE CANDIDATE --model benchhand-structured-bench
```

Use Git refs or full commit SHAs for `BASELINE` and `CANDIDATE`. Use
`--case astronomy` for one matched trial first. All five cases can take several
minutes on a CPU. For a different local OpenAI-compatible server, pass its
loopback `http://127.0.0.1:PORT/v1` endpoint with `--endpoint`. Record the
runtime version, exact model digest or quantization, and generation settings
alongside results. A seed and zero temperature reduce sampling variation but
don't guarantee identical results across different runtimes or hardware.

A pass needs the correct list call, the correct read call, and a final answer
with the fixture's key item. The script reports each result and the pass counts;
a server/transport error interrupts the benchmark rather than counting as a
model failure. Five small, read-only tasks are a smoke test, not a general model
reliability estimate. The harness does not cover Tauri IPC, native tools, or
approval policy.
