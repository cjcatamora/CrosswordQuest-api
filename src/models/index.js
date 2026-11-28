// ONE Sequelize instance (one connection pool) for the whole API.
// Every other file imports it from here - nobody opens a second one.
const { Sequelize, DataTypes } = require('sequelize');
const env = require('../config/env');
const dbConfig = require('../config/database')[env.nodeEnv];

const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  dbConfig
);

// Week 11: load your models here, one line each, then add their associations.
const User = require('./user')(sequelize, DataTypes);
const QuestionSet = require('./question-set')(sequelize, DataTypes);
const Clue = require('./clue')(sequelize, DataTypes);
const CrosswordGrid = require('./crossword-grid')(sequelize, DataTypes);
const GameSession = require('./game-session')(sequelize, DataTypes);
const Player = require('./player')(sequelize, DataTypes);
const Answer = require('./answer')(sequelize, DataTypes);

// Associations = the relationship lines of the ERD, read in both directions.
User.hasMany(QuestionSet, { foreignKey: 'host_id' });
QuestionSet.belongsTo(User, { foreignKey: 'host_id', as: 'host' });
QuestionSet.hasMany(Clue, { foreignKey: 'set_id', as: 'questions' });
Clue.belongsTo(QuestionSet, { foreignKey: 'set_id', as: 'questionSet' });

User.hasMany(GameSession, { foreignKey: 'host_id' });
GameSession.belongsTo(User, { foreignKey: 'host_id', as: 'host' });

QuestionSet.hasMany(GameSession, { foreignKey: 'set_id' });
GameSession.belongsTo(QuestionSet, { foreignKey: 'set_id' });

CrosswordGrid.hasOne(GameSession, { foreignKey: 'grid_id' });
GameSession.belongsTo(CrosswordGrid, { foreignKey: 'grid_id' });

GameSession.hasMany(Player, { foreignKey: 'session_id' });
Player.belongsTo(GameSession, { foreignKey: 'session_id' });

GameSession.hasMany(Answer, { foreignKey: 'session_id' });
Answer.belongsTo(GameSession, { foreignKey: 'session_id' });
Player.hasMany(Answer, { foreignKey: 'player_id' });
Answer.belongsTo(Player, { foreignKey: 'player_id' });
Clue.hasMany(Answer, { foreignKey: 'clue_id' });
Answer.belongsTo(Clue, { foreignKey: 'clue_id' });

User.hasMany(Player, { foreignKey: 'user_id' });
Player.belongsTo(User, { foreignKey: 'user_id' });

module.exports = {
  sequelize,
  Sequelize,
  DataTypes,
  User,
  QuestionSet,
  Clue,
  CrosswordGrid,
  GameSession,
  Player,
  Answer,
};