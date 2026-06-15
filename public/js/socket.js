const initSocket = () => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user'));
  
  if (!token || !user) {
    window.location.href = 'login.html';
    return null;
  }

  const socket = io({
    auth: {
      token: token
    }
  });

  socket.on('connect', () => {
    socket.emit('online', user._id);
  });

  socket.on('connect_error', (err) => {
    console.error('Socket connection error:', err.message);
    if (err.message === 'Authentication error') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = 'login.html';
    }
  });

  return { socket, user, token };
};
