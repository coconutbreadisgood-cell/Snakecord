import React from 'react';
import { useDispatch } from 'react-redux';
import { HashRouter, Route } from 'react-router-dom';
import { createMuiTheme } from '@material-ui/core/styles';
import { ThemeProvider } from '@material-ui/styles';

import './App.css';
import './theme.css';
import Dashboard from '../Dashboard/Dashboard';
import Auth from '../Auth/Auth';
import Builder from '../Builder/Builder';
import { signIn } from '../../actions';
import { supabase } from '../../lib/supabase';
import createHashHistory from '../../history';

function App() {
  // Dispatch
  const dispatch = useDispatch();

  // Restore the Supabase session on load, then pull the profile row so the
  // dashboard knows the username.
  React.useEffect(() => {
    const restoreSession = async () => {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session) return;

      const { data: profile } = await supabase
        .from('users')
        .select('username')
        .eq('id', session.user.id)
        .maybeSingle();

      dispatch(
        signIn({
          userId: session.user.id,
          userName: (profile && profile.username) || session.user.email || 'user'
        })
      );
      createHashHistory.push('/dashboard');
    };
    void restoreSession();
  }, [dispatch]);

  return (
    <ThemeProvider theme={theme}>
      <HashRouter>
        <Route path="/dashboard" exact component={Dashboard} />
        <Route path="/" exact component={Auth} />
      </HashRouter>
      <Builder />
    </ThemeProvider>
  );
}

export default App;

const theme = createMuiTheme({
  overrides: {
    MuiTooltip: {
      tooltip: {
        fontSize: '14px',
        backgroundColor: 'black'
      }
    },
    MuiSnackbarContent: {
      root: {
        backgroundColor: '#202225',
        color: 'white'
      }
    },
    MuiAppBar: {
      colorPrimary: {
        backgroundColor: '#36393E',
        position: 'absolute'
      }
    }
  },
  palette: {
    type: 'dark',
    primary: {
      main: '#7289da'
    },
    secondary: {
      main: '#3ca374'
    }
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    fontSize: 14,
    fontWeightLight: 400,
    fontWeightRegular: 500,
    fontWeightMedium: 600
  }
});
