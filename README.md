# TaskForge

TaskForge is a React + Vite task management app for teams and individual workflows. Organize work across workspaces, track task priorities and due dates, and manage team assignments and availability.

**Author:** Uday Kiran darla - udaykirandarla2002@gmail.com

## Features

- Create, edit, complete, delete, and prioritize tasks
- Dashboard sections for overdue, upcoming, on-hold, and completed tasks
- Put tasks on hold or resume them from task details
- Search tasks, filter by assignee or priority, and sort by creation or due date
- Manage team members, roles, and task assignments
- Schedule team-member leave by date range, with Today and Tomorrow shortcuts
- See leave status in team details and assignee filters
- Switch between dark and light themes; the selected theme is saved
- Manage multiple workspaces and import or export JSON backups
- Persist app data in browser local storage

## Dashboard preview

![TaskForge dark dashboard showing team members, overdue tasks, and multiple task priorities](./public/demo-dashboard-dark.png)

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

## Desktop app (Electron)

Build the web app before starting Electron; the desktop app loads the generated `dist/` files:

```bash
npm run build
npm run electron-start
```

### Build and install the Windows desktop app

Create the Windows installer with:

```bash
npm run build
npm run dist
```

The installer is written to `release/`. Run the generated `TaskForge Setup <version>.exe` and follow the installer prompts to install TaskForge.

## Folder Structure

- `src/`
  - `components/` - reusable UI components like `Sidebar`, `TaskCard`, and `UserSetupModal`
  - `context/TaskContext.jsx` - app state management with reducer actions
  - `pages/` - application pages such as `Dashboard` and `Settings`
  - `utils/` - helper utilities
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
