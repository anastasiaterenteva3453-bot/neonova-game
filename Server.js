const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/neonova_visual_preview.html');
});

const rooms = new Map();

io.on('connection', socket => {
  socket.on('room:join', ({code, name} = {}, done = () => {}) => {
    code = String(code || '').trim().toUpperCase();
    name = String(name || 'NovaPlayer').trim();

    if (!code) return done({ok:false, error:'Введите код комнаты'});

    let room = rooms.get(code);
    if (!room) {
      room = {code, players:new Map(), host:socket.id};
      rooms.set(code, room);
    }

    if (room.players.size >= 6) {
      return done({ok:false, error:'Комната заполнена'});
    }

    room.players.set(socket.id, {id:socket.id, name, ready:false, score:0});
    socket.data.room = code;
    socket.join(code);

    const data = {
      code,
      players:[...room.players.values()]
    };

    done({ok:true, room:data});
    io.to(code).emit('room:update', data);
  });

  socket.on('room:ready', ({ready} = {}) => {
    const room = rooms.get(socket.data.room);
    const player = room?.players.get(socket.id);
    if (!player) return;
    player.ready = Boolean(ready);
    io.to(room.code).emit('room:update', {
      code:room.code,
      players:[...room.players.values()]
    });
  });

  socket.on('room:start', (_, done = () => {}) => {
    const room = rooms.get(socket.data.room);
    if (!room) return done({ok:false});
    io.to(room.code).emit('room:started');
    done({ok:true});
  });

  socket.on('disconnect', () => {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room) return;
    room.players.delete(socket.id);
    if (!room.players.size) rooms.delete(code);
    else io.to(code).emit('room:update', {
      code,
      players:[...room.players.values()]
    });
  });
});

server.listen(PORT, '0.0.0.0');





