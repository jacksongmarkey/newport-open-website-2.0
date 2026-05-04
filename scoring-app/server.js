const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);

const DATA_FILE = path.join(__dirname, 'scores.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

// SSE clients
let sseClients = [];

app.use(express.json());

// Par values for 18 holes (standard par 72 — adjust as needed)
const PARS = [4,5,3,4,4,3,4,5,4, 4,3,5,4,4,3,5,4,4];

// Load or initialize scores
function loadData() {
  if (fs.existsSync(DATA_FILE)) {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  }
  return { teams: [], locked: false };
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function broadcast(data) {
  const msg = JSON.stringify(data);
  sseClients = sseClients.filter(res => !res.writableEnded);
  sseClients.forEach(res => res.write(`data: ${msg}\n\n`));
}

function calcTotals(team) {
  let gross = 0, net = 0, holesPlayed = 0;
  team.scores.forEach((s, i) => {
    if (s !== null && s !== undefined && s !== '') {
      const score = parseInt(s);
      gross += score;
      net += score - PARS[i];
      holesPlayed++;
    }
  });
  return { gross, net, holesPlayed };
}

// GET all data
app.get('/api/state', (req, res) => {
  const data = loadData();
  res.json({ ...data, pars: PARS });
});

// POST - add a team
app.post('/api/teams', (req, res) => {
  const data = loadData();
  const { name, players } = req.body;
  if (!name) return res.status(400).json({ error: 'Team name required' });
  if (data.teams.find(t => t.name.toLowerCase() === name.toLowerCase())) {
    return res.status(400).json({ error: 'Team name already exists' });
  }
  const team = {
    id: Date.now().toString(),
    name,
    players: players || '',
    scores: Array(18).fill(null),
    createdAt: new Date().toISOString()
  };
  data.teams.push(team);
  saveData(data);
  broadcast({ type: 'update', teams: data.teams, pars: PARS });
  res.json(team);
});

// POST - update a score
app.post('/api/score', (req, res) => {
  const data = loadData();
  const { teamId, hole, score } = req.body; // hole is 0-indexed
  const team = data.teams.find(t => t.id === teamId);
  if (!team) return res.status(404).json({ error: 'Team not found' });
  if (hole < 0 || hole > 17) return res.status(400).json({ error: 'Invalid hole' });
  const val = score === '' || score === null ? null : parseInt(score);
  team.scores[hole] = val;
  saveData(data);
  broadcast({ type: 'update', teams: data.teams, pars: PARS });
  res.json({ ok: true });
});

// DELETE - reset all scores (admin)
app.delete('/api/reset', (req, res) => {
  saveData({ teams: [], locked: false });
  broadcast({ type: 'update', teams: [], pars: PARS });
  res.json({ ok: true });
});

// SSE endpoint
app.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();
  const data = loadData();
  res.write(`data: ${JSON.stringify({ type: 'update', teams: data.teams, pars: PARS })}\n\n`);
  sseClients.push(res);
  req.on('close', () => {
    sseClients = sseClients.filter(c => c !== res);
  });
});

// Static files served LAST so API routes take priority
app.use(express.static(PUBLIC_DIR));

const PORT = 3000;
server.listen(PORT, () => console.log(`Newport Open Scoring running on port ${PORT}`));
