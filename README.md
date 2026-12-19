# dsh-background-jobs-sidebar

[中文说明](README.zh.md)

Streams active background jobs from every session and unowned shared jobs
into **Activity hub** (`@miorin/dsh-activity-hub`) in the left sidebar.

## Installation

Requires DeepSeek Harness `0.3.0-rc.4` and `@miorin/dsh-activity-hub` (installed together
in **List Modular Improvement Plan**).
To install standalone, open **Plugins → Add plugin** and add both `@miorin/dsh-activity-hub`
and `@miorin/dsh-background-jobs-sidebar`.

## Usage

- Running and stopping jobs appear in **Activity hub** with a **Job** tag (business dot for running,
  warning dot for stopping).
- Click a job owned by an active session to jump straight to that session.
  Shared jobs or jobs from archived sessions stay read-only.
- Auto-hide when empty, default expansion, and adaptive footer height are configured in **Activity hub** settings.
- When **Activity hub** is not enabled, this plugin shows a setup notice on its detail page
  and keeps the sidebar untouched.

[Development and verification](docs/README.md)
