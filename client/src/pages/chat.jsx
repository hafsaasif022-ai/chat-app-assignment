import { useState, useEffect, useRef } from "react";
import api from "../api/axios";
import { useAuth } from "../context/authContext";
import { connectSocket, disconnectSocket, getSocket } from "../socket";

const Chat = () => {
  const { user, logout } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [onlineCount, setOnlineCount] = useState(0);
  const [selectedUser, setSelectedUser] = useState(null);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const messagesEndRef = useRef(null);
  const selectedUserRef = useRef(null);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await api.get("/users");
        setUsers(res.data);
      } catch (err) {
        console.error("Failed to load users", err);
      }
    };
    fetchUsers();
  }, []);

  useEffect(() => {
    const socket = connectSocket();

    socket.on("online:count", (count) => {
      setOnlineCount(count);
    });

    socket.on("chat:unread", (unreadList) => {
      const counts = {};
      unreadList.forEach((item) => {
        counts[item.userId] = item.count;
      });
      setUnreadCounts(counts);
    });

    socket.on("chat:unread:update", ({ userId, count }) => {
      setUnreadCounts((prev) => ({ ...prev, [userId]: count }));
    });

    socket.on("chat:history", (history) => {
      setMessages(history);
    });

    socket.on("chat:message", (message) => {
      const currentSelected = selectedUserRef.current;
      const isRelevant =
        currentSelected &&
        (message.sender === currentSelected._id ||
          message.receiver === currentSelected._id);

      if (isRelevant) {
        setMessages((prev) => [...prev, message]);
        if (message.sender === currentSelected._id) {
          socket.emit("chat:read", currentSelected._id);
        }
      }
    });

    socket.emit("chat:unread");

    return () => {
      disconnectSocket();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSelectUser = (u) => {
    setSelectedUser(u);
    setMessages([]);
    const socket = getSocket();
    if (socket) {
      socket.emit("chat:history", u._id);
      socket.emit("chat:read", u._id);
    }
    setUnreadCounts((prev) => ({ ...prev, [u._id]: 0 }));
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!text.trim() || !selectedUser) return;

    const socket = getSocket();
    socket.emit("chat:send", { to: selectedUser._id, text: text.trim() });
    setText("");
  };

  const filteredUsers = users.filter((u) =>
    u.username.toLowerCase().includes(search.toLowerCase())
  );

  const getInitial = (name) => name?.charAt(0).toUpperCase();

  const formatTime = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div style={styles.container}>
      <div
        style={{
          ...styles.sidebar,
          display: isMobile && selectedUser ? "none" : "flex",
          width: isMobile ? "100%" : "320px",
        }}
      >
        <div style={styles.sidebarHeader}>
          <div style={styles.headerLeft}>
            <div style={styles.avatarSmall}>{getInitial(user?.username)}</div>
            <div>
              <div style={styles.username}>{user?.username}</div>
              <div style={styles.status}>Logged in</div>
            </div>
          </div>
          <button onClick={logout} style={styles.logoutButton}>
            Logout
          </button>
          <div style={styles.onlineCount}>• Online: {onlineCount}</div>
        </div>

        <input
          type="text"
          placeholder="Search users"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={styles.searchBox}
        />

        <div style={styles.userList}>
          {filteredUsers.map((u) => (
            <div
              key={u._id}
              style={{
                ...styles.userItem,
                backgroundColor:
                  selectedUser?._id === u._id ? "#f0f2f5" : "transparent",
              }}
              onClick={() => handleSelectUser(u)}
            >
              <div style={styles.avatarSmall}>{getInitial(u.username)}</div>
              <div style={styles.userInfo}>
                <div style={styles.userName}>{u.username}</div>
                <div style={styles.lastMsg}>Tap to chat</div>
              </div>
              {unreadCounts[u._id] > 0 && (
                <div style={styles.unreadBadge}>{unreadCounts[u._id]}</div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          ...styles.rightPanel,
          display: isMobile && !selectedUser ? "none" : "flex",
          width: isMobile ? "100%" : "auto",
        }}
      >
        {!selectedUser ? (
          <div style={styles.emptyStateWrapper}>
            <div style={styles.emptyState}>
              <div style={styles.emptyIcon}>💬</div>
              <div style={styles.emptyTitle}>WhatsApp Style Chat</div>
              <div style={styles.emptySubtitle}>
                Select a user from the left to start chatting.
              </div>
              <div style={styles.emptyOnline}>Online users: {onlineCount}</div>
            </div>
          </div>
        ) : (
          <div style={styles.chatWindow}>
            <div style={styles.chatHeader}>
              {isMobile && (
                <button
                  onClick={() => setSelectedUser(null)}
                  style={styles.backButton}
                >
                  ←
                </button>
              )}
              <div style={styles.avatarSmall}>
                {getInitial(selectedUser.username)}
              </div>
              <div style={styles.chatHeaderName}>{selectedUser.username}</div>
            </div>

            <div style={styles.messagesArea}>
              {messages.map((msg) => {
                const isSent = msg.sender === user._id;
                return (
                  <div
                    key={msg._id}
                    style={{
                      ...styles.bubbleWrapper,
                      justifyContent: isSent ? "flex-end" : "flex-start",
                    }}
                  >
                    <div
                      style={{
                        ...styles.bubble,
                        backgroundColor: isSent ? "#d9fdd3" : "#ffffff",
                      }}
                    >
                      <span>{msg.text}</span>
                      <div style={styles.bubbleTime}>
                        {formatTime(msg.createdAt)}
                        {isSent && (
                          <span style={styles.ticks}>
                            {msg.read ? " ✓✓" : " ✓"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <form style={styles.inputArea} onSubmit={handleSend}>
              <input
                type="text"
                placeholder="Type a message"
                value={text}
                onChange={(e) => setText(e.target.value)}
                style={styles.messageInput}
              />
              <button type="submit" style={styles.sendButton}>
                ➤
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

const styles = {
  container: {
    display: "flex",
    height: "100vh",
  },
  sidebar: {
    width: "320px",
    borderRight: "1px solid #e0e0e0",
    backgroundColor: "#fff",
    display: "flex",
    flexDirection: "column",
  },
  sidebarHeader: {
    padding: "12px 16px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    borderBottom: "1px solid #e0e0e0",
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  avatarSmall: {
    width: "36px",
    height: "36px",
    borderRadius: "50%",
    backgroundColor: "#00a884",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "bold",
    fontSize: "14px",
    flexShrink: 0,
  },
  username: {
    fontSize: "14px",
    fontWeight: "600",
    color: "#111b21",
  },
  status: {
    fontSize: "12px",
    color: "#667781",
  },
  onlineCount: {
    fontSize: "12px",
    color: "#00a884",
    fontWeight: "500",
    whiteSpace: "nowrap",
  },
  logoutButton: {
    background: "none",
    border: "1px solid #00a884",
    color: "#00a884",
    borderRadius: "6px",
    padding: "4px 10px",
    fontSize: "12px",
    cursor: "pointer",
  },
  searchBox: {
    margin: "10px 16px",
    padding: "8px 12px",
    borderRadius: "8px",
    border: "1px solid #e0e0e0",
    fontSize: "13px",
    outline: "none",
    backgroundColor: "#f0f2f5",
  },
  userList: {
    flex: 1,
    overflowY: "auto",
  },
  userItem: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px 16px",
    cursor: "pointer",
    borderBottom: "1px solid #f5f5f5",
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: "14px",
    fontWeight: "500",
    color: "#111b21",
  },
  lastMsg: {
    fontSize: "12px",
    color: "#667781",
  },
  unreadBadge: {
    backgroundColor: "#25d366",
    color: "#fff",
    fontSize: "11px",
    fontWeight: "bold",
    borderRadius: "50%",
    minWidth: "18px",
    height: "18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "0 4px",
  },
  rightPanel: {
    flex: 1,
    backgroundColor: "#efeae2",
    display: "flex",
    flexDirection: "column",
  },
  emptyStateWrapper: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    textAlign: "center",
    color: "#54656f",
  },
  emptyIcon: {
    fontSize: "48px",
    marginBottom: "12px",
  },
  emptyTitle: {
    fontSize: "18px",
    fontWeight: "500",
    marginBottom: "6px",
  },
  emptySubtitle: {
    fontSize: "13px",
    color: "#667781",
  },
  emptyOnline: {
    marginTop: "10px",
    fontSize: "13px",
    color: "#00a884",
    fontWeight: "600",
  },
  chatWindow: {
    display: "flex",
    flexDirection: "column",
    height: "100%",
    width: "100%",
  },
  chatHeader: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "12px 16px",
    backgroundColor: "#fff",
    borderBottom: "1px solid #e0e0e0",
  },
  backButton: {
    background: "none",
    border: "none",
    fontSize: "20px",
    cursor: "pointer",
    marginRight: "4px",
    color: "#111b21",
  },
  chatHeaderName: {
    fontSize: "15px",
    fontWeight: "600",
    color: "#111b21",
  },
  messagesArea: {
    flex: 1,
    overflowY: "auto",
    padding: "16px",
    display: "flex",
    flexDirection: "column",
  },
  bubbleWrapper: {
    display: "flex",
    marginBottom: "8px",
  },
  bubble: {
    maxWidth: "60%",
    padding: "8px 12px",
    borderRadius: "8px",
    fontSize: "14px",
    color: "#111b21",
    boxShadow: "0 1px 1px rgba(0,0,0,0.1)",
  },
  bubbleTime: {
    fontSize: "10px",
    color: "#667781",
    textAlign: "right",
    marginTop: "4px",
  },
  ticks: {
    color: "#53bdeb",
  },
  inputArea: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px 16px",
    backgroundColor: "#fff",
    borderTop: "1px solid #e0e0e0",
  },
  messageInput: {
    flex: 1,
    padding: "10px 14px",
    borderRadius: "20px",
    border: "1px solid #e0e0e0",
    fontSize: "14px",
    outline: "none",
    backgroundColor: "#f0f2f5",
  },
  sendButton: {
    width: "36px",
    height: "36px",
    borderRadius: "50%",
    backgroundColor: "#00a884",
    color: "#fff",
    border: "none",
    cursor: "pointer",
    fontSize: "14px",
  },
};

export default Chat;