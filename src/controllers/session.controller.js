const { matchedData } = require('express-validator');
const sessionService = require('../services/session.service');

// What a client is allowed to see of a game. The code is the public handle, not the id.
function toJson(session) {
  return {
    code: session.join_code,
    status: session.status,
    set_id: Number(session.set_id),
    host_id: Number(session.host_id),
    shareable_link: session.shareable_link,
    current_position: session.current_position,
    question_started_at: session.question_started_at,
    started_at: session.started_at,
    ended_at: session.ended_at,
    created_at: session.created_at,
  };
}

async function create(req, res) {
  const { set_id } = matchedData(req, { locations: ['body'] });
  const session = await sessionService.create(set_id, req.user);
  res.status(201).json(toJson(session));
}

async function get(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const session = await sessionService.get(code);
  res.status(200).json(toJson(session));
}

async function changeStatus(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const { status, current_position: currentPosition } = matchedData(req, { locations: ['body'] });
  const session = await sessionService.changeStatus(code, { status, currentPosition }, req.user);
  res.status(200).json(toJson(session));
}

module.exports = { create, get, changeStatus };
