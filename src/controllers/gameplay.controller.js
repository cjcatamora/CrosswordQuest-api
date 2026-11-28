const { matchedData } = require('express-validator');
const gameplayService = require('../services/gameplay.service');

async function question(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  res.status(200).json(await gameplayService.currentQuestion(code, req.user));
}

async function answer(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const body = matchedData(req, { locations: ['body'] });
  res.status(201).json(await gameplayService.submitAnswer(code, body, req.user));
}

async function leaderboard(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const { limit } = matchedData(req, { locations: ['query'] });
  res.status(200).json(await gameplayService.leaderboard(code, limit || 10));
}

module.exports = { question, answer, leaderboard };
