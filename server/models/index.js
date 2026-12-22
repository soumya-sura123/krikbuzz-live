import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const make = (name, def, index, opts) => {
  const s = new Schema(def, { timestamps: true, ...opts });
  if (index) s.index(index, { unique: true });
  return model(name, s);
};
const user = { type: Schema.Types.ObjectId, ref: 'User' };
export const User = make('User', { name: String, email: { type: String, unique: true }, password: String, role: { type: String, enum: ['fan','admin'], default: 'fan' } });
export const Match = make('Match', { _id: String, title: String, demo: Boolean });
export const Ball = make('Ball', { matchId: String, seq: Number, cycle: Number, innings: Number, over: Number, ball: Number, batter: String, bowler: String, runs: Number, extra: String, wicket: Boolean, commentary: String, score: Object }, { matchId: 1, seq: 1 }, { minimize: false });
export const Prediction = make('Prediction', { user, matchId: String, cycle: Number, innings: Number, over: Number, bucket: String, points: { type: Number, default: null } }, { user: 1, matchId: 1, cycle: 1, innings: 1, over: 1 });
export const ChatMessage = make('ChatMessage', { user, name: String, matchId: String, text: String });
