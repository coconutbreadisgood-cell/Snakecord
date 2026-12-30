import { ACTION, ChatActionTypes, SignOutAction } from '../actions/types';

export interface ChatStore {
  servers: {
    [serverName: string]: {
      channels: {
        [channelName: string]: { from: string; msg: string; date: Date }[];
      };
    };
  };
  privateMessages: {
    [userPM: string]: { from: string; to: string; msg: string; date: Date }[];
  };
  activeServer: string;
  activeChannel: string;
  activeUserList: { user_name: string }[];
  activeView: string;
  activePMUser: string;
}

const initialState: ChatStore = {
  servers: {},
  privateMessages: {},
  activeServer: '',
  activeChannel: '',
  activeUserList: [],
  activeView: 'servers',
  activePMUser: ''
};

// Keys change when something is renamed, so selections are matched by id
const sameId = (keys: string[], key: string) => keys.find(k => k.split('-')[1] === key.split('-')[1]);

export const chatReducer = (state: ChatStore = initialState, action: ChatActionTypes | SignOutAction): ChatStore => {
  switch (action.type) {
    case ACTION.SIGN_OUT:
      return initialState;
    case ACTION.RECEIVE_SOCKET_MESSAGE: {
      const { channelId, from, msg, date } = action.payload;
      for (const server of Object.keys(state.servers)) {
        const channels = state.servers[server].channels;
        const channel = Object.keys(channels).find(k => k.split('-')[1] === channelId);
        if (!channel) continue;
        return {
          ...state,
          servers: {
            ...state.servers,
            [server]: { channels: { ...channels, [channel]: [...channels[channel], { from, msg, date }] } }
          }
        };
      }
      return state;
    }
    case ACTION.RECEIVE_SOCKET_PRIVATE_MESSAGE:
      if (state.privateMessages[action.payload.user]) {
        return {
          ...state,
          privateMessages: {
            ...state.privateMessages,
            [action.payload.user]: [
              ...state.privateMessages[action.payload.user],
              { from: action.payload.from, to: action.payload.to, msg: action.payload.msg, date: action.payload.date }
            ]
          }
        };
      } else
        return {
          ...state,
          privateMessages: {
            ...state.privateMessages,
            [action.payload.user]: [
              { from: action.payload.from, to: action.payload.to, msg: action.payload.msg, date: action.payload.date }
            ]
          }
        };
    case ACTION.GET_INITIAL_DATA: {
      const { servers, privateMessages } = action.payload;
      const serverKeys = Object.keys(servers);
      const activeServer = sameId(serverKeys, state.activeServer) || serverKeys[0] || '';
      const channelKeys = activeServer ? Object.keys(servers[activeServer].channels) : [];
      const activeChannel = sameId(channelKeys, state.activeChannel) || channelKeys[0] || '';
      return { ...state, servers, privateMessages, activeServer, activeChannel };
    }
    case ACTION.CHANGE_SERVER: {
      const activeServer = sameId(Object.keys(state.servers), action.payload);
      if (!activeServer) return state;
      return { ...state, activeServer, activeChannel: Object.keys(state.servers[activeServer].channels)[0] || '' };
    }
    case ACTION.CHANGE_CHANNEL:
      return { ...state, activeChannel: action.payload };
    case ACTION.CHANGE_VIEW:
      return { ...state, activeView: action.payload, activePMUser: Object.keys(state.privateMessages)[0] };
    case ACTION.CHANGE_PM_USER:
      return { ...state, activePMUser: action.payload };
    case ACTION.UPDATE_ACTIVE_USERS:
      return { ...state, activeUserList: action.payload };
    default:
      return { ...state };
  }
};
