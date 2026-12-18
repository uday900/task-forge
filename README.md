# TaskForge

TaskForge is a React + Vite task management app for teams and individual workflows. Organize work across workspaces, track task priorities and due dates, and manage team assignments and availability.

**Author:** Uday Kiran — Full stack developer

For the full feature catalogue, interaction flows, data model, and architecture, see the [TaskForge project guide](./overview).

## Features

- Create, edit, complete, delete, and prioritize tasks
- Add, rename, complete, and delete subtasks; completed subtasks sort last
- Attach, download, and remove files on task details; attachments are included in JSON backups (4 MB app-data safety limit)
- Schedule one-time tasks or recurring daily, weekly, monthly, or every-X-day tasks; daily, weekly, and monthly series continue on completion, while every-X-day tasks create X repeat occurrences
- Pin up to three active tasks and quickly select, complete, or delete multiple tasks
- Clear completed tasks by date range, with a permanent-delete confirmation
- Dashboard sections for overdue, upcoming, on-hold, and completed tasks
- Put tasks on hold or resume them from task details
- Search tasks, filter by assignee or priority, and sort by creation or due date
- Manage team members, roles, and task assignments
- Schedule team-member leave by date range, with Today and Tomorrow shortcuts
- See leave status in team details and assignee filters
- Switch between dark and light themes; the selected theme is saved
- Manage multiple workspaces and import or export JSON backups
- Configure workspace-scoped browser reminders, daily task digests, and snoozes
- Persist app data in browser local storage

## Dashboard preview

![TaskForge dark dashboard showing workspace navigation, task metrics, and overdue, upcoming, on-hold, and completed task lists](./public/demo-dashboard-dark.png)

The screenshot uses sample team and task data.

## Installation

```bash
npm install
```

## Development

Start the development server:

```bash
npm run dev
```

Open the local URL shown in the terminal to preview the app.

## Build

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Desktop app

Run the Electron app with the Vite development server:

```bash
npm run electron:dev
```

Build the renderer with relative asset paths and launch it in Electron:

```bash
npm run electron:build
```

Desktop notifications use the same active-workspace notification rules as the web app. Task data, theme selection, and attachments continue to use local storage and the existing JSON backup format.

## Folder Structure

- `src/`
  - `components/` - reusable UI components like `Sidebar`, `TaskCard`, and `UserSetupModal`
  - `context/TaskContext.jsx` - app state management with reducer actions
  - `features/attachments-desktop/` - desktop-only task attachment selection
  - `platform/` - runtime capability detection
  - `pages/` - application pages such as `Dashboard` and `Settings`
  - `utils/` - helper utilities
- `electron/` - Electron main process, preload bridge, and desktop icon
- `public/` - static assets
- `index.html` - application entry HTML
- `vite.config.js` - Vite configuration

## Built With

- React
- Vite
- Tailwind CSS
- React Router DOM
- React Context and `useReducer`

## Notes

- App data is stored locally in the browser; it is not synchronized to a server.
- The user setup modal requires a name, email, and role before the app interface becomes available.
