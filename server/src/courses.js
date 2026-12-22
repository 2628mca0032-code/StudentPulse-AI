// Course milestones and resources are curated here. AI output never controls link targets.
const courses = {};
function course(name, summary, skills, exercise, hours, guide, url, practice, second) {
  courses[name] = {
    name,
    summary,
    skills: skills.split(', '),
    exercise,
    hours,
    links: [
      { label: guide, url },
      { label: practice, url: second },
    ],
  };
}
course(
  'Python',
  'Automate work and write reusable programs.',
  'Functions, Collections, Exceptions, Files',
  'Read a CSV of marks, reject invalid rows and print the top three scores.',
  8,
  'Python tutorial',
  'https://docs.python.org/3/tutorial/',
  'Data structures',
  'https://docs.python.org/3/tutorial/datastructures.html',
);
course(
  'Java',
  'Build typed applications with classes and interfaces.',
  'Classes, Inheritance, Collections, Exceptions',
  'Build a library checkout system with due dates and a custom exception.',
  10,
  'Learn Java',
  'https://dev.java/learn/',
  'Java collections',
  'https://dev.java/learn/api/collections-framework/',
);
course(
  'Web Development',
  'Build interfaces that work on phones and desktops.',
  'HTML, CSS, JavaScript, React',
  'Create a responsive course finder with a filter and empty state.',
  12,
  'MDN core modules',
  'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core',
  'Learn React',
  'https://react.dev/learn',
);
course(
  'SQL',
  'Design relational tables and answer questions with queries.',
  'SELECT, Joins, Aggregates, Keys',
  'Join students to attempts and report average marks per course, including students with no attempts.',
  6,
  'SQLBolt exercises',
  'https://sqlbolt.com/',
  'PostgreSQL tutorial',
  'https://www.postgresql.org/docs/current/tutorial.html',
);
course(
  'Backend',
  'Connect clients and databases through reliable APIs.',
  'HTTP, REST APIs, Validation, Caching',
  'Build a small projects API, reject missing dates and test a missing record.',
  12,
  'FastAPI tutorial',
  'https://fastapi.tiangolo.com/tutorial/',
  'MDN HTTP',
  'https://developer.mozilla.org/en-US/docs/Web/HTTP',
);
course(
  'Git',
  'Track changes and collaborate without losing work.',
  'Branches, Commits, Merging, Remotes',
  'Create a branch, commit a feature, resolve a small conflict and merge.',
  4,
  'Pro Git',
  'https://git-scm.com/book/en/v2',
  'Branching practice',
  'https://learngitbranching.js.org/',
);
course(
  'DSA',
  'Choose efficient ways to store data and solve problems.',
  'Arrays, Trees, Searching, Complexity',
  'Implement binary search and count comparisons on input sizes 8, 32 and 128.',
  14,
  'GeeksforGeeks DSA',
  'https://www.geeksforgeeks.org/dsa/dsa-tutorial-learn-data-structures-and-algorithms/',
  'Visualise algorithms',
  'https://visualgo.net/en',
);
course(
  'Data Analysis',
  'Turn raw data into conclusions you can explain.',
  'Cleaning, Statistics, Charts, pandas',
  'Clean a class dataset, chart the median by group and explain two limitations.',
  10,
  'pandas tutorials',
  'https://pandas.pydata.org/docs/getting_started/intro_tutorials/index.html',
  'SQLBolt exercises',
  'https://sqlbolt.com/',
);
course(
  'Software Engineering',
  'Design, test and maintain software in a team.',
  'Requirements, Design, Testing, Agile',
  'Write a feature specification, draw its control flow and test the boundary cases.',
  10,
  'GeeksforGeeks SE',
  'https://www.geeksforgeeks.org/software-engineering/software-engineering/',
  'Full stack roadmap',
  'https://roadmap.sh/full-stack',
);
course(
  'Machine Learning',
  'Train models and check how well they generalise.',
  'Features, Training, Evaluation, Classification',
  'Train a simple classifier, compare with a baseline and explain two mistakes.',
  16,
  'Google ML course',
  'https://developers.google.com/machine-learning/crash-course',
  'scikit-learn guide',
  'https://scikit-learn.org/stable/getting_started.html',
);
const paths = {};
function path(name, summary, subjects, project) {
  const tracks = subjects.split('|');
  paths[name] = {
    name,
    summary,
    tracks,
    project,
    hours: tracks.reduce((n, t) => n + courses[t].hours, 0) + 12,
  };
}
path(
  'Software Engineer',
  'Design features, write code and test how the pieces work together.',
  'Java|DSA|Git|SQL|Software Engineering|Backend',
  'Campus placement planner with eligibility checks, a database and automated tests',
);
path(
  'Backend Developer',
  'Build APIs, handle data and keep services reliable.',
  'Python|Git|SQL|Backend|DSA|Software Engineering',
  'Study planner API with data validation, a weekly summary and endpoint tests',
);
path(
  'Full Stack Developer',
  'Own the user interface, server logic and data flow.',
  'Web Development|Git|Python|SQL|Backend|Software Engineering',
  'Student portal with a responsive dashboard, a real API and a test plan',
);
path(
  'Data Analyst',
  'Find patterns, check assumptions and explain results.',
  'SQL|Python|Data Analysis|Git',
  'Placement trends report with reproducible queries and a dashboard',
);
path(
  'AI/ML Engineer',
  'Turn datasets into models and evaluate predictions.',
  'Python|Data Analysis|DSA|Machine Learning|Git|Backend',
  'Model evaluation dashboard with a prediction API and error analysis',
);
path(
  'Frontend Developer',
  'Build accessible, responsive interfaces and test real interactions.',
  'Web Development|Git|DSA|Software Engineering',
  'Accessible course finder with keyboard navigation, saved choices and tests',
);
const goals = Object.fromEntries(Object.values(paths).map((p) => [p.name, p.tracks]));
module.exports = { paths, courses, goals };
