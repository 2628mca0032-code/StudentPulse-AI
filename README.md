# StudentPulse AI V4

## Quick start on Windows

The React interface is already built. One Node.js server runs the website and the API.

1. Install Node.js 22 or 24 with npm. Stop the old V2 or V3 processes using Ctrl+C.
2. Extract this ZIP in a new folder. Keep the old version as a backup.
3. Copy your old private `server/.env` into the new `server` folder. The same MongoDB URI and database name let you use your existing accounts, assessments and projects. The ZIP contains no credentials.
4. Double-click `Start-StudentPulse.cmd`. Keep the terminal open. The first start needs internet to install server dependencies. Atlas also requires a working connection.
5. Open [Admin sign in](http://localhost:5000/admin) with your existing admin email and password. The [regular sign-in page](http://localhost:5000/) also directs admin accounts to the console. Use the port printed in the terminal if your configuration overrides 5000.

The same steps work from a terminal in the extracted project folder.

```powershell
cd server
npm ci
npm start
```

### If your existing login still opens the student page

Sign out and try the dedicated admin link. Check that the new backend is running and uses the same database as V2 or V3. The login screen cannot grant administrator permissions.

If your account only has the student role, use a separate registered account you own for administration. Register it at the regular sign-in page if needed. In a new terminal in the extracted project folder, run the following once. Replace the example address with the actual registered email.

```powershell
cd server
node scripts/make-admin.js admin@example.com
```

Sign in again at `/admin`. This owner-only command changes the role and invalidates that account's existing sessions. There is no default admin password. Keep a separate student login to demonstrate the student features. Administrators are excluded from the student list and its totals.

### Fresh installation

If you don't have the old configuration, copy `server/.env.example` to `server/.env`. Set `MONGODB_URI` to a running MongoDB 5+ instance, preferably a current supported release, or your own Atlas connection including the database name. Generate a random signing secret locally and put the output in `JWT_SECRET`.

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Start the server and register an account, then use the promotion step above. Keep all secrets on the server. If your original ZIP was exposed publicly, rotate the database password, signing secret and Gemini key. Never commit or send the private environment file.

## Admin guide

| Page | What you can do |
| --- | --- |
| Dashboard | Review totals, average quiz score, completed projects, recent registrations and career goal distribution. Select 7, 14 or 30 days for activity. |
| Students | Search across names, email, career goals and skills. Filter by goal and access status, sort, page through all results or export matching students as CSV. Keep the export private. |
| Student details | Click a name or eye icon for contact details, skills, goal, student ID, join date, sign-in date, assessment history and projects. |
| Edit | Change name, email, career goal or skills. An email change invalidates the existing login. |
| Suspend | Open a student's details and select Suspend. Access ends on the next authenticated request. Reactivate to allow a new login. |
| Assessments | Review individual attempts and marks by topic. Original results are read-only. |
| Projects | Search by student or project, filter by status and view descriptions, dates and task completion. Students manage their own projects. |
| Activity log | Review administrator changes made since V3, with the administrator and timestamp. |
| Trash | Restore deleted accounts or permanently delete a student after typing the matching email. |

- Adding a student creates a student account only. Provide the password privately. Automatic invitation email is not enabled.
- Student totals include suspended accounts. Active means sign-in is enabled. Accounts in Trash cannot sign in, and their records are excluded from analytics. Restoring maintains their earlier suspension status. Their email remains reserved while in Trash.
- Permanent deletion removes the user, projects and assessment history from the live database. Administrative log entries are retained with the student displayed as deleted. If cleanup is interrupted, retry permanent deletion from Trash. Back up the database before permanent changes.
- Average score is the mean percentage across attempts. Daily chart buckets use India time. Historical sign-in dates before V3 may appear as “Not recorded”. Refresh data using the circular arrow.

## Student features and setup

Open `START-HERE.html` in the extracted folder for a short walkthrough. The server serves the built app at [Student sign in](http://localhost:5000/). A separate admin login is available at [Admin sign in](http://localhost:5000/admin). Do not open the files inside client/dist directly.

### What students can do

1. In **My profile**, set the current course, skills and a career goal. Without a saved goal, the app previews Software Engineer. With no current course selected, comparison starts from the most recent single-course test or Software Engineering.
2. **Assessments** offers ten courses and 240 original prompts. Each session draws five MCQs and five typed answers. Each is worth one point. Option order is shuffled. Within a course, the previous set is excluded when generating the next set. Weekly sets have their own rotation. The bank is finite, so older questions can return. A browser refresh or New set starts over and discards unanswered work. Submitted tests remain accessible from history. Old five-question results keep their original denominators.
3. Short answers use a term, command or numerical result. The server checks accepted variants and common formatting. A full paragraph can miss the expected answer even when the reasoning is sound. Each review shows the supplied and expected answers. Store these results as practice evidence only.
4. **Weekly check-in** preselects courses from the last seven days of practice, study entries and roadmap completions. Log external study with a course and optionally a topic. The app prioritises these topics and spreads ten questions across the selected courses. If a topic has too few unseen questions, the set includes other topics in the same course. Change your selection before starting. The first reminder is due seven days after registration, then seven days after the last weekly submission. A regular attempt does not reset it.
5. **Skill analysis** compares the two question formats across up to eight recent mixed tests. A chart bar opens the corresponding review. Course coverage means the share of roadmap courses attempted. The review explains strengths, practice priorities and a suggested week of work. The study links are curated and open separately. The workspace displays up to 100 recent attempts.
6. **Compare courses** compares two subjects or career paths by scope, shared and new skills, exercise hours, practical tasks, learning material and your practice history. Swap sides or switch goals explicitly. The example workloads are estimates for this app's practice plan, not course durations or time-to-employment promises.
7. **Career roadmap** supports Software Engineer, Backend Developer, Full Stack Developer, Data Analyst, AI/ML Engineer and Frontend Developer. The sequence is predefined for each goal. Tested topics guide your next exercise. Set a weekly pace on your device, mark milestones complete and create a project from the final portfolio idea. Each goal has its own saved progress.
8. **Projects** requires a start date and a deadline. The initial five tasks are editable. Keep 1–20 tasks, reorder, rename, remove or add them. Date changes redistribute due dates across the inclusive time span. Each completed task carries equal weight. Status updates as tasks are checked. Open an older undated project and choose Set a schedule. Previously completed projects start with their default tasks checked. Earlier in-progress projects have no historic task counts, so mark the work already done.
9. **Notifications** opens from the bell. In-app alerts refresh each minute and on window focus. The student can mark items read. Incomplete projects show completed and remaining percentages, days left or overdue, and the next task.

### Gemini configuration

- A MongoDB connection and a JWT signing secret are required. One optional server-side Gemini API key powers all three AI features. You do not need an external quiz API or a paid notification account for the built-in features.
- Reuse a working `GEMINI_API_KEY` only inside `server/.env`. Keep the existing key private. If your current model is unavailable, choose a supported GenerateContent model in `GEMINI_MODEL`. The new example uses `gemini-3.5-flash-lite`. Restart the server after configuration changes. In the admin dashboard, scroll to **Gemini connection** and press **Test Gemini**. This sends a small, student-free request that can consume provider quota. The presence of a key alone does not verify connectivity.
- With the integration active, enable the **AI question sets** checkbox to generate scenario variants based on vetted concepts. The app retains the expected answer and checks scores locally on the server. Generated wording may be ambiguous. Choose a fresh built-in set for a deterministic prompt.
- Opening a new result requests Gemini feedback automatically if configured. Successful test feedback is saved. Skill analysis and Compare with AI have separate request buttons. Gemini receives relevant course names, goals, practice metrics, topic names and expected answers. The app excludes student names, emails, typed answers, passwords and private project descriptions from these prompts.
- If the provider is offline, misconfigured, rate-limited or returns invalid content, the app uses clearly labelled built-in questions, evidence-based feedback and catalogue comparisons. AI requests are limited to 18 per user per 15-minute window on one server. The upstream provider can apply its own limits.

### Browser reminders

Select the bell and press **Enable alerts** on each supported browser. Allow notifications for this site on localhost or HTTPS. Service workers and Web Push must be available. For a deployed server, configure a real VAPID contact using `VAPID_SUBJECT` in the server environment. VAPID keys are generated once in MongoDB. The server must be running to deliver reminders, including when the app tab is closed. Browsers and operating systems can delay or suppress delivery.

The server checks on startup and every 15 minutes between 09:00 and 21:00 India time. It sends one weekly prompt per due week and at most one project push per day for a due milestone, project start, weekly progress point or approaching deadline. Lock-screen messages omit student names and project titles. A device subscription expires after 90 days. Explicit student sign-out turns it off. Re-enable alerts when needed. No SMS or email credentials are used.

### How the code is organised

| File | Purpose |
|---|---|
| client/src/StudentWorkspace.jsx | Navigation, session data, in-app notifications and refresh |
| client/src/learn | Student views, quiz player, review, comparisons, timeline and visual theme |
| client/src/admin | Admin dashboard, search, management, records and Gemini connection check |
| server/src/learning.js | Authenticated student routes, results, study and project updates |
| server/src/questions.txt and quiz.js | Curated prompts, answer variants, rotation and server-side scoring |
| server/src/courses.js | Career sequences, exercise estimates, projects and learning links |
| server/src/mentor.js | Gemini requests, response validation and plain-text feedback |
| server/src/planner.js and reminders.js | Task dates, alerts, browser subscription management and scheduling |
| server/src/admin.js and auth.js | Role checks, admin actions, activity log and CSV export |

MongoDB retains established users, assessments and projects. New fields support the study log, current course, milestones, task dates and per-format scoring. Unsubmitted tests are valid for 24 hours. The test session is retained another 30 days to support rotation. Saved results are stored separately. See server/test for isolated database tests.

### Learning references

The course catalogue links to targeted resources including [roadmap.sh](https://roadmap.sh/full-stack), [MDN](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core), [GeeksforGeeks](https://www.geeksforgeeks.org/software-engineering/software-engineering/), [Python](https://docs.python.org/3/tutorial/), [Dev.java](https://dev.java/learn/), [SQLBolt](https://sqlbolt.com/), [FastAPI](https://fastapi.tiangolo.com/tutorial/), [Pro Git](https://git-scm.com/book/en/v2), [pandas](https://pandas.pydata.org/docs/getting_started/intro_tutorials/index.html) and [Google ML](https://developers.google.com/machine-learning/crash-course). External pages require internet. The project does not track what you read on those sites. Use Log study to bring that material into weekly revision.


## Development and verification

The source is in `client/src` and `server/src`. V3 adds account flags and administrative activity records to the existing MongoDB database. No manual migration or data import is required. Stop older versions before running V4.

To edit the frontend, leave the backend on port 5000. Run these commands in a separate terminal from the project root.

```powershell
cd client
npm ci
npm run dev
```

Open [Vite admin](http://localhost:5173/admin). Vite proxies API requests to port 5000. For another API address use `client/.env.example` as a guide. After frontend changes, run `npm run build` in the client folder to regenerate the files served by Express. The included build uses bundled fonts and the same origin for API calls.

Run `npm test` in the server directory with a disposable local MongoDB server listening on 127.0.0.1 port 27017. Set TEST_MONGO_PORT to use another local port. Tests use a random temporary database and remove it afterwards. They ignore your configured database URI.

This package is intended for local project use. Before hosting real records, set up HTTPS, access and backup policies, sign-in rate limits, password recovery and email verification. The app uses bearer tokens in session storage. It does not send reminder emails or text messages.
