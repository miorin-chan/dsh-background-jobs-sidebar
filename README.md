# Background jobs sidebar

[简体中文](README.zh.md)

The expanded left sidebar lists live jobs directly above the account control.
It shows the jobs and their owners across sessions, including shared jobs.
Select a row with a known session to open its conversation.
The list updates as jobs start, begin stopping, and settle.

In DeepSeek Harness `0.3.0-rc.4`, open **Plugins → Add plugin** and enter `@miorin/dsh-background-jobs-sidebar`
for a standalone installation.
You can also enable it in the locally installed **List Modular Improvement Plan**.
Both bundles use the same plugin row, so enable one at a time.

The **Background jobs** section starts collapsed. Turn on **Expand by default** on the plugin detail page
or in the **Background jobs sidebar** row in **List Modular Improvement Plan**.
The setting applies in this browser the next time you open or reload the page, if space allows.
Click the section heading to expand or collapse it for the current page only.

The list follows the same DSH job registry as the session header.
It also shows foreground commands while DSH tracks them as jobs.
[Development and verification](docs/README.md)

## Screenshots

Expand **Background jobs** to see live jobs and the sessions they belong to.
The screenshots show the Chinese interface.

| | Light | Dark |
| --- | --- | --- |
| Expanded job list | ![Expanded background jobs section showing two running jobs and their sessions (light theme)](docs/assets/screenshots/main-light.png) | ![Expanded background jobs section showing two running jobs and their sessions (dark theme)](docs/assets/screenshots/main-dark.png) |
| Collapsed job list | ![Collapsed background jobs section showing a count of two (light theme)](docs/assets/screenshots/entry-light.png) | ![Collapsed background jobs section showing a count of two (dark theme)](docs/assets/screenshots/entry-dark.png) |
