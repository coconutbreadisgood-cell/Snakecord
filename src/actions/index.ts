import { ThunkDispatch } from 'redux-thunk';
import { supabase, toKey } from '../lib/supabase';
import { AnyAction } from 'redux';

import {
  ACTION,
  UpdateActiveStateAction,
  ChangeServerAction,
  ChangeChannelAction,
  ChangeViewAction,
  ChangePmUserAction,
  LoadUserDataAction,
  LoadInitialData,
  SignInAction,
  SignInData,
  SignOutAction,
  SendJoinVoiceData,
  SendJoinVoiceAction,
  ReceiveJoinVoiceData,
  ReceiveJoinVoiceAction,
  SendRtcSignalData,
  ReceiveRtcSignalData,
  ReceiveRtcSignalAction,
  SendRtcSignalAction,
  SendLeaveVoiceAction,
  ReceiveLeaveVoiceAction,
  SendLeaveVoiceData,
  ReceiveLeaveVoiceData,
  ClearVoiceConnectionAction
} from './types';
import {
  SendMessageData,
  ReceiveMessageData,
  SendPrivateMessageData,
  ReceivePrivateMessageData,
  AddChannelData,
  AddServerData
} from './types';
import {
  SendMessageAction,
  ReceiveMessageAction,
  SendPrivateMessageAction,
  ReceivePrivateMessageAction,
  AddChannelAction,
  AddServerAction
} from './types';

// Action to send a message (Handled by socket middleware)
export const sendMessage = (message: SendMessageData): SendMessageAction => ({
  type: ACTION.SEND_SOCKET_MESSAGE,
  payload: message
});

// Action to add message to a channel (Handled by socket middleware)
export const receiveMessage = (message: ReceiveMessageData): ReceiveMessageAction => ({
  type: ACTION.RECEIVE_SOCKET_MESSAGE,
  payload: message
});

// Action to send new private message (Handled by socket middleware)
export const sendPrivateMessage = (message: SendPrivateMessageData): SendPrivateMessageAction => ({
  type: ACTION.SEND_SOCKET_PRIVATE_MESSAGE,
  payload: message
});

// Action to send new private message (Handled by socket middleware)
export const receivePrivateMessage = (message: ReceivePrivateMessageData): ReceivePrivateMessageAction => ({
  type: ACTION.RECEIVE_SOCKET_PRIVATE_MESSAGE,
  payload: message
});

// Action to send a join voice channel message (Handles by socket middleware)
export const sendJoinVoice = (data: SendJoinVoiceData): SendJoinVoiceAction => ({
  type: ACTION.SEND_SOCKET_JOIN_VOICE,
  payload: data
});

// Action to receive join voice channel message (Handles by socket middlware)
export const receiveJoinVoice = (data: ReceiveJoinVoiceData): ReceiveJoinVoiceAction => ({
  type: ACTION.RECEIVE_SOCKET_JOIN_VOICE,
  payload: data
});

export const sendRtcSignal = (data: SendRtcSignalData): SendRtcSignalAction => ({
  type: ACTION.SEND_SOCKET_RTC_SIGNAL,
  payload: data
});

export const sendLeaveVoice = (data: SendLeaveVoiceData): SendLeaveVoiceAction => ({
  type: ACTION.SEND_SOCKET_LEAVE_VOICE,
  payload: data
});

export const receiveLeaveVoice = (data: ReceiveLeaveVoiceData): ReceiveLeaveVoiceAction => ({
  type: ACTION.RECEIVE_SOCKET_LEAVE_VOICE,
  payload: data
});

export const clearVoiceConnection = (): ClearVoiceConnectionAction => ({
  type: ACTION.CLEAR_VOICE_CONNECTION,
  payload: null
});

export const receiveRtcSignal = (data: ReceiveRtcSignalData): ReceiveRtcSignalAction => ({
  type: ACTION.RECEIVE_SOCKET_RTC_SIGNAL,
  payload: data
});

// Action to add Channel to a Server
export const addChannel = (channel: AddChannelData): AddChannelAction => ({
  type: ACTION.ADD_CHANNEL,
  payload: channel
});

// Action to add Server to server list
export const addServer = (server: AddServerData): AddServerAction => ({
  type: ACTION.ADD_SERVER,
  payload: server
});

// Get active user list in given server
export const updateActiveUserList = (serverId: string) => async (dispatch: ThunkDispatch<{}, {}, AnyAction>) => {
  const { data: members } = await supabase.from('guild_members').select('member_id').eq('guild_id', serverId);
  const ids = (members || []).map((m: any) => m.member_id);
  if (ids.length === 0) {
    dispatch({ type: ACTION.UPDATE_ACTIVE_USERS, payload: [] });
    return;
  }
  const { data: users } = await supabase.from('users').select('username').in('id', ids);
  dispatch({
    type: ACTION.UPDATE_ACTIVE_USERS,
    payload: (users || []).map((u: any) => ({ user_name: u.username }))
  });
};

// Action creator to update active state (socket middleware)
export const updateActiveState = (): UpdateActiveStateAction => ({
  type: ACTION.UPDATE_ACTIVE_STATE,
  payload: null
});

// Action to change the current Active Server
export const changeServer = (server: string) => (dispatch: ThunkDispatch<{}, {}, AnyAction>) => {
  dispatch(updateActiveUserList(server.split('-')[1]));
  dispatch<ChangeServerAction>({ type: ACTION.CHANGE_SERVER, payload: server });
};

// Action to change the current Active Channel
export const changeChannel = (channel: string): ChangeChannelAction => ({
  type: ACTION.CHANGE_CHANNEL,
  payload: channel
});

// Action to change the current active view
export const changeView = (view: string): ChangeViewAction => ({
  type: ACTION.CHANGE_VIEW,
  payload: view
});

// Action to change active user we have private message open with
export const changePMUser = (user: string): ChangePmUserAction => ({
  type: ACTION.CHANGE_PM_USER,
  payload: user
});

// Loads user Data. Gets all Servers + Channel History straight from Supabase
export const loadUserData = (userId: string) => async (dispatch: ThunkDispatch<{}, {}, AnyAction>) => {
  const { data: memberships } = await supabase.from('guild_members').select('guild_id').eq('member_id', userId);
  const { data: ownedGuilds } = await supabase.from('guilds').select('id').eq('owner_id', userId);

  const guildIds = Array.from(
    new Set([
      ...(memberships || []).map((m: any) => m.guild_id),
      ...(ownedGuilds || []).map((g: any) => g.id)
    ])
  );

  const data: LoadInitialData = { servers: {}, privateMessages: {} } as LoadInitialData;

  if (guildIds.length > 0) {
    const { data: guilds } = await supabase.from('guilds').select('id, name').in('id', guildIds);
    const { data: channels } = await supabase
      .from('channels')
      .select('id, guild_id, name')
      .in('guild_id', guildIds)
      .order('created_at', { ascending: true });

    const channelIds = (channels || []).map((c: any) => c.id);
    const { data: messages } = channelIds.length
      ? await supabase
          .from('messages')
          .select('id, channel_id, author_id, content, created_at')
          .in('channel_id', channelIds)
          .order('created_at', { ascending: true })
          .limit(500)
      : { data: [] as any[] };

    const { data: users } = await supabase.from('users').select('id, username');
    const nameById = new Map((users || []).map((u: any) => [u.id, u.username]));

    (guilds || []).forEach((guild: any) => {
      const serverKey = toKey(guild.name, guild.id);
      const serverChannels: { [channelName: string]: any[] } = {};

      (channels || [])
        .filter((c: any) => c.guild_id === guild.id)
        .forEach((channel: any) => {
          serverChannels[toKey(channel.name, channel.id)] = (messages || [])
            .filter((m: any) => m.channel_id === channel.id)
            .map((m: any) => ({
              from: nameById.get(m.author_id) || 'unknown',
              to: '',
              msg: m.content,
              date: new Date(m.created_at)
            }));
        });

      data.servers[serverKey] = { channels: serverChannels };
    });
  }

  const firstServer = Object.keys(data.servers)[0];
  if (firstServer) {
    const firstServerId = firstServer.split('-')[1];
    if (firstServerId) dispatch(updateActiveUserList(firstServerId));
  }
  dispatch<LoadUserDataAction>({ type: ACTION.GET_INITIAL_DATA, payload: data });
};

// On sign in
export const signIn = (user: SignInData): SignInAction => ({
  type: ACTION.SIGN_IN,
  payload: user
});

// On sign out
export const signOut = (): SignOutAction => ({
  type: ACTION.SIGN_OUT,
  payload: null
});
