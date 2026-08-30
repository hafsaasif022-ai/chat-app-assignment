import { io } from "socket.io-client";

let socket;

export const connectSocket = () => {
  socket = io("http://localhost:5000", {
    withCredentials: true, // sends the jwt cookie automatically
  });
  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};