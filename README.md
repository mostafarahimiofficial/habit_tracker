# Learning Progress & Habit Tracker

A modern, responsive tracker built with HTML, CSS, JavaScript, and a Python Flask backend using SQLite.

## Features

- Add learning topics like `Python`, `JavaScript`, or `Design`
- Log progress entries for each topic with notes and progress percentage
- Track daily habits and mark them complete
- Modern dashboard UI with progress and habit summaries
- SQLite storage for persistent state

## Getting started

1. Open a terminal in `learning_habit_tracker`
2. Create a Python virtual environment (recommended):

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

3. Install dependencies:

```powershell
pip install -r requirements.txt
```

4. Run the app:

```powershell
python app.py
```

5. Open a browser and visit:

```text
http://127.0.0.1:5000
```

## How to use

- Use the `New topic` form to create a skill column, for example `Python`.
- Add progress entries under `Progress entries` and choose a topic.
- Create habits and toggle daily completion.
- The dashboard updates automatically.

## Notes

- Database file is stored in `data/tracker.db`.
- The app initializes the database automatically on first run.
