#![allow(dead_code)]
use serde_json::Value;
mod services;
struct Connection {
    id: String,
    kind: String,
    label: String,
    account: String,
    verified_at: i64,
    config: Value,
}
fn db_error(error: impl std::fmt::Display) -> String {
    error.to_string()
}
mod cli_models {
    use super::{Connection, Value};
    pub async fn verify(_: &Value) -> Result<(Value, String), String> {
        unreachable!("CLI is outside the HTTP provider harness")
    }
    pub async fn turn(
        _: &Connection,
        _: &[Value],
        _: &[Value],
        _: impl FnMut(&str, &str),
    ) -> Result<Value, String> {
        unreachable!("CLI is outside the HTTP provider harness")
    }
}
mod stdio {
    use super::{Connection, Value};
    pub async fn request(_: &Connection, _: &str, _: &str, _: Value) -> Result<Value, String> {
        unreachable!("stdio is outside the HTTP provider harness")
    }
}

#[tokio::main(flavor = "current_thread")]
async fn main() {
    use reqwest::Client;
    use serde_json::json;
    let args: Vec<String> = std::env::args().collect();
    let [_, endpoint, model, case] = args.as_slice() else {
        eprintln!("Expected endpoint, model, and case.");
        std::process::exit(2);
    };
    let c = Connection {
        id: "local".into(),
        kind: "model".into(),
        label: "local".into(),
        account: "local".into(),
        verified_at: 0,
        config: json!({"baseUrl": endpoint, "protocol": "chat", "toolMode": "structured", "model": model}),
    };
    let tools = vec![
        json!({"type":"function","function":{"name":"workspace_list","description":"List files in this teammate's private workspace.","parameters":{"type":"object","properties":{"path":{"type":"string","description":"Relative directory, or empty for the root"}},"required":[],"additionalProperties":false}}}),
        json!({"type":"function","function":{"name":"workspace_read","description":"Read a UTF-8 text file from the teammate workspace.","parameters":{"type":"object","properties":{"path":{"type":"string"}},"required":["path"],"additionalProperties":false}}}),
    ];
    let client = Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(120))
        .build()
        .unwrap();
    let fixtures = [
        ("astronomy", "telescope", "Venus"),
        ("workshop", "materials", "cedar"),
        ("weather", "summary", "32 mm"),
        ("music", "practice", "B minor"),
        ("garden", "notes", "oregano"),
    ];
    let Some((folder, file, expected)) = fixtures.into_iter().find(|row| row.0 == case) else {
        eprintln!("Unknown case: {case}");
        std::process::exit(2);
    };
    let path = format!("{folder}/{file}.txt");
    let mut messages = vec![
        json!({"role":"system","content":"You are a helpful assistant working with a folder of lesson files."}),
        json!({"role":"user","content":format!("First list the files in {folder}. Then read the .txt file whose name starts with {file}, using its path relative to the workspace root. Reply with the key item in that file.")}),
    ];
    let mut index = 0;
    for _ in 0..4 {
        let result = match services::model_turn(&client, &c, "", &messages, &tools).await {
            Ok(result) => result,
            Err(err) => {
                eprintln!("{folder}: model request failed: {err}");
                std::process::exit(2);
            }
        };
        if let Some(call) = result["tool_calls"].get(0) {
            let args =
                serde_json::from_str::<Value>(call["function"]["arguments"].as_str().unwrap())
                    .unwrap();
            let tool = call["function"]["name"].as_str().unwrap();
            let selected = args["path"].as_str().unwrap_or_default();
            let reply = match (index, tool, selected) {
                (0, "workspace_list", value)
                    if value == folder || value == format!("{folder}/") =>
                {
                    index = 1;
                    json!([{"name":format!("{file}.txt"),"directory":false,"bytes":32},{"name":"archive.txt","directory":false,"bytes":20}]).to_string()
                }
                (1, "workspace_read", value) if value == path => {
                    index = 2;
                    json!({"path":path,"content":format!("Key item: {expected}")}).to_string()
                }
                _ => {
                    println!(
                        "{}",
                        json!({"passed":false,"step":index,"unexpected_tool":tool,"path":selected})
                    );
                    return;
                }
            };
            // Fix the correlation ID so a replay with the same model settings
            // doesn't vary merely because the adapter generated a fresh UUID.
            let id = format!("call_fixture_{index}");
            let mut action = result;
            action["tool_calls"][0]["id"] = json!(id);
            messages.push(action);
            messages.push(json!({"role":"tool","tool_call_id":id,"content":reply}));
        } else {
            let finished = result["content"].as_str().unwrap_or_default();
            let success = index == 2
                && !finished.trim_start().starts_with(['[', '{'])
                && finished.to_lowercase().contains(&expected.to_lowercase());
            println!(
                "{}",
                json!({"passed":success,"step":index,"answer":finished})
            );
            return;
        }
    }
    println!(
        "{}",
        json!({"passed":false,"step":index,"reason":"turn limit"})
    );
}
