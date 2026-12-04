# User guide

How to set up Benchhand, connect your accounts and tools, and what to expect from this release. For building from source, see the [README](../README.md#build-from-source).

This guide follows the current development branch. Some features, including the terminal and native Anthropic API connection, are newer than the v0.4.2 pre-release packages.

## First run

1. Install the package for your OS. On Windows the app uses WebView2; the installer can provision the runtime. On Linux use a desktop session with WebKitGTK 4.1 and a working Secret Service keyring.
2. Choose the model tool you already use. Personalization is optional; the app opens directly to a short start screen.
3. For an existing signed-in Claude Code, Codex CLI or Gemini CLI, connect it in **Models**. For local intelligence, start [Ollama](https://ollama.com/download) or LM Studio. Use **Models** to download an Ollama model, then **Use this model**. For cloud intelligence, open **Models → Connect cloud API** and supply the provider’s API base URL and key.
4. For an API or local server, choose **Discover**, select a model, and verify the connection. For a signed-in CLI, choose a model and check the installation. The first model is assigned to teammates that do not already have one.
5. Give a teammate a task. Its page shows each step of the run, a details panel and the full activity log. Results can be copied or exported as Markdown.
6. Decide in **Approvals**. Each action is shown as it will appear (a Slack message, a GitHub issue, a click or keystroke), with the exact inputs one click away. Choose **Edit** to change values before approving. The edited inputs are what runs, and the teammate is told what changed.

For local models without native function calling, try **Structured actions** in the connection’s tool settings. The model must still be capable of following the JSON action instructions. **Text only** disables tool calling.

### Work with a local folder

Open **Folders → Add a folder**, choose an assistant, then select a project or notes folder in the system picker. A manual path is available too. Use **Start a task here** to give that assistant work in the folder. It can list and read text files, propose new files or edits, and save after you approve each write. For a small edit, it can propose an exact text replacement; Benchhand applies it only if the original text still occurs exactly once. File tools use relative paths inside the selected root; paths and links leading outside it are rejected.

One folder is attached per assistant. Stop its running/paused tasks before changing or disconnecting the folder. Disconnecting leaves every file where it is. Tasks record the folder used for their run. Text files are limited to 1 MB and directory lists to 100 entries. This does not grant shell execution or sandbox independent MCP/native tools. Relevant file contents go to the model you choose, including a cloud provider or signed-in cloud CLI when selected.

### Use the terminal

The desktop package also includes `benchhand-terminal` (`benchhand-terminal.exe` on Windows). Run it from a terminal to open an interactive session, or pass a command directly:

```text
benchhand-terminal team
benchhand-terminal run research Summarize the open work in my folder
benchhand-terminal approvals
benchhand-terminal approve <approval-id>
```

Use `team` to find teammate IDs and their connected models, `tasks` to see recent work, and `show <task-id>` to read a result. Run `help` for all commands. Review the exact inputs with `approvals` before deciding; `reject <approval-id>` declines an action. Tasks and approvals are shared with the desktop workspace. Leaving the terminal does not cancel a running task.

The terminal starts the desktop workspace in the background if needed; a desktop session and unlocked operating system credential store are required. If the terminal executable was moved away from the desktop executable, open Benchhand first or set `BENCHHAND_APP` to the desktop executable's absolute path. When using the optional `TEAMMATE_DATA_DIR` override, open Benchhand with the same override first. On Windows, invoke the executable by its full install path or add its folder to PATH.

### GitHub and Slack

GitHub uses a personal access token. Grant metadata and issues read access for the repositories you want to use; add issues write access if you want approved issue creation. Existing token permissions determine what is accessible.

Slack uses a bot or user token. Typical scopes are `channels:read`, `groups:read`, `channels:history`, `groups:history`, and `chat:write`. Invite the app to the channels it should read. Slack workspace policy and token scopes may limit access.

### Computer use

Open **Computer**, select teammates, choose an access duration, and enable screen access. Allow mouse and keyboard separately. Start a task such as “Capture my desktop and describe the open window; ask before interacting.” An image capable model or an explicitly chosen vision companion is required to understand screenshots. Access expires and resets on restart. Ctrl+Alt+Escape and the tray stop control revoke access between actions. The interface reports when the global shortcut is unavailable.

Windows native control works through OS capture and input APIs. Linux X11 is supported. Wayland capture and input depend on your compositor and desktop portals; grant the OS permission when prompted. Secure desktops, elevated windows, and protected content remain subject to operating system restrictions.

### Browser tools and plugins

Open **Marketplace**, select Playwright Browser, and review the exact npm version before installing. Node.js with npm must be installed and visible on PATH. The app manages the server process and browser state. You can also connect an existing Playwright HTTP server or import a stdio configuration, a Teammate JSON manifest, or a manifest bundle.

Use **Installed** to disable, review an update, apply a plugin theme, or uninstall. Add a signed community catalog through **Catalogs**. Read the [plugin and publishing guide](PLUGINS.md) for supported manifests, runtimes, credentials, signatures, and bundles.

#### Connect Linear

1. In Linear, create a restricted [personal API key](https://linear.app/docs/mcp#bearer-token) with read-only access to the workspace or teams you want Benchhand to see. Start with read-only access.
2. In Benchhand, open **Marketplace → Discover**, select **Official MCP Registry**, and search for `app.linear/linear`. Select **Review & install** on that exact listing.
3. Confirm that **What will run** shows a Streamable HTTP endpoint under `https://mcp.linear.app/`. Choose `https://mcp.linear.app/mcp/readonly` when offered, or use `https://mcp.linear.app/mcp` with the restricted key. Paste the key into **Bearer token**, not into the URL, a manifest, or a task prompt. Benchhand stores it in the OS credential store.
4. Select **Install plugin**, find Linear under **Installed**, then ask a teammate to find a known issue by ID and summarize it. Benchhand pauses for approval even for read-only MCP calls. In **Approvals**, check the tool name and issue ID before allowing the lookup. Write tools, if your key and endpoint expose them, also ask for approval.

If the registry does not find the official listing, use **Marketplace → Import plugin**, paste `{"mcpServers":{"Linear":{"url":"https://mcp.linear.app/mcp/readonly"}}}`, and select **Review plugin**. Enter the key in **API key / bearer token** and select **Verify & connect**. Benchhand does not run Linear's interactive OAuth flow.

### Routines and delegation

Create a routine in **Routines** with a teammate, task context, timing, time zone, and missed-run policy. The app must be running and the computer awake. Enable tray background work and sign-in startup in **Preferences** if desired. Missed occurrences coalesce to one catch-up run or are skipped; concurrent occurrences of the same routine never overlap. External actions still require approval. History links each occurrence to its task.

Teammates can use **team_directory** and **delegate_task** during ordinary tasks. Each child uses its own model and private workspace; its parent must pass the necessary context. Results and failures return automatically. The task detail page shows parent and child links. Canceling a parent cancels active descendants. The shared turn budget, concurrent run limit, three-level depth limit, and 32-child limit keep work bounded.

### Phone access

The [Android app](../mobile/android/README.md) lets you approve or reject waiting actions, give a teammate a task, and run routines while you are away from the computer. Phone access is off until you pair a phone.

1. Install [Tailscale](https://tailscale.com/download) on the computer and the phone, and sign in to the same account on both.
2. On the computer, open **Preferences → Phone** and choose **Pair a phone**. A QR code and a pairing code appear.
3. In the Android app, scan the QR code or paste the code.

The computer answers only devices on your Tailscale network (and itself), on port 47615. The phone holds a random key; the computer stores only its hash. Choose **Pair a new phone** to replace the key, or **Turn off phone access** to stop answering. The phone checks for new approvals about every 15 minutes, so a notification can arrive up to that long after an action starts waiting. The computer must be on, awake and running Benchhand.

For signed-in CLI setup, provider reasoning, activity filters and transcript exports, see [Models and live activity](MODELS_AND_ACTIVITY.md).

## Where your data lives

The default location is the OS application data directory for `dev.localteam.teammate`. To choose a different local workspace, set `TEAMMATE_DATA_DIR` to an absolute directory before launching. This changes the database and file workspace location; credentials remain in the OS credential store.

## Current boundaries

This is an early desktop release with the four core workflows implemented. It does not bundle model inference or model weights. It supports OpenAI-compatible model endpoints and the Anthropic Messages API; other proprietary protocols may require a compatible endpoint or signed-in CLI. Anthropic API text streams into task activity; tool requests wait for a complete response before they can run. The marketplace supports MCP HTTP and stdio tools, npm runtimes, signed declarative catalogs, teammate packs, and themes; it does not promise compatibility with arbitrary native plugins. Interactive OAuth, legacy SSE-only transports, and OCI package management need a compatible bridge or an explicitly configured local program.

Model quality and tool reliability vary. A weak text model may not reliably perform an agent workflow. A vision companion supplies descriptions, with the usual image interpretation limitations. No inference model is bundled, and downloads follow the model runtime’s supported formats and licenses.

External services and cloud models receive the context needed for the action. A vision companion receives tool images when configured. Local storage is not encrypted by the app; OS key storage protects credentials separately. Workspace path checks are intended to prevent accidental file escape, not to sandbox an untrusted native extension. Imported MCP tools may have broad access on the server; review their inputs and run only servers you trust.

Interrupted direct tasks pause on restart. Interrupted delegated leaf tasks report a failure to their waiting parent; pending approvals and delegation continuations remain durable. An interrupted model download can resume cached layers through Ollama. GitHub/Slack browsing currently shows bounded first pages rather than complete account exports. Disconnecting a connection pauses active task runs. The desktop process must stay open or in its tray for tasks and schedules to continue.
