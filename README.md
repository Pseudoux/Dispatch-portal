# Transport Dispatch Portal

Public website + database. Anyone with the link can add and view records.

## Deploy (free): Neon database + Render web service

### 1. Create the database (Neon)
1. Sign up at https://neon.tech and create a project.
2. Copy the connection string (starts with `postgresql://`).
   The table is created automatically on first start.

### 2. Put the code on GitHub
1. Create a new GitHub repository.
2. Upload everything in this folder (server.js, package.json, public/, .gitignore).

### 3. Deploy on Render
1. Sign up at https://render.com and click New > Web Service.
2. Connect your GitHub repo.
3. Settings:
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
4. Under Environment, add: `DATABASE_URL` = your Neon connection string.
5. Click Deploy. You get a public link like `https://your-app.onrender.com`.

Share that link with anyone. Records are saved in the database, so they
persist across refreshes, devices and browsers.

### Notes
- Render's free plan sleeps after inactivity; the first visit afterwards can take ~30-60 seconds.
- Anyone with the link can add and view records. To restrict access, ask for a password or login to be added.
- Run locally: `npm install`, then `DATABASE_URL=postgresql://... npm start`, open http://localhost:3000
