import React, { useState, KeyboardEvent } from 'react';
import { useDispatch } from 'react-redux';
import {
  Paper,
  Button,
  Card,
  CardContent,
  Typography,
  CardActionArea,
  CardMedia,
  Slide,
  TextField,
  Grid,
  IconButton
} from '@material-ui/core';
import { GroupAdd, Person, ArrowBack } from '@material-ui/icons';
import { supabase, usernameToEmail } from '../../lib/supabase';

import createHashHistory from '../../history';
import { signIn } from '../../actions';

export default function Auth() {
  // Dispatch
  const dispatch = useDispatch();

  // Local state to control Modal Windows + Data fields
  const [mainVisible, setMainVisible] = useState(true);
  const [mainDirection, setMainDirection]: any = useState('left');
  const [createVisible, setCreateVisible] = useState(false);
  const [createDirection, setCreateDirection]: any = useState('left');
  const [loginVisible, setLoginVisible] = useState(false);
  const [loginDirection, setLoginDirection]: any = useState('left');
  const [userName, setUserName] = useState('');
  const [userNameError, setUserNameError] = useState(false);
  const [userNameErrorMsg, setUserNameErrorMsg] = useState('');
  const [userPass, setUserPass] = useState('');
  const [userPassError, setUserPassError] = useState(false);
  const [userPassErrorMsg, setUserPassErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Shows the main modal (sets transition directions and views to visible / non visible)
  const showMain = () => {
    setMainDirection('left');
    setMainVisible(true);
    setCreateVisible(false);
    setCreateDirection('right');
    setLoginVisible(false);
    setLoginDirection('right');
  };

  // Handles showing the Join Server window
  const showCreateAccount = () => {
    setCreateDirection('left');
    setMainDirection('right');
    setCreateVisible(true);
    setMainVisible(false);
  };

  // Handles showing the Create Server window
  const showLoginAccount = () => {
    setLoginDirection('left');
    setMainDirection('right');
    setLoginVisible(true);
    setMainVisible(false);
  };

  // Handles and checks keypress and calls the callback method
  const handleKeyPress = (e: KeyboardEvent, callBack: Function) => {
    if (e.key === 'Enter') {
      callBack();
    }
  };

  // Validates input and calls callback function
  const handleOnSubmit = (userName: string, userPass: string, callBack: Function) => {
    let error = false;
    if (userName === '') {
      setUserNameError(true);
      setUserNameErrorMsg('Name cannot be empty');
      error = true;
    } else setUserNameError(false);
    if (userPass.length < 6) {
      setUserPassError(true);
      setUserPassErrorMsg('Passwords must be 6 characters');
      error = true;
    } else setUserPassError(false);

    if (!error) {
      callBack();
    }
  };

  // Handles creation of account and calls sign in action
  const handleCreateAccount = async (userName: string, userPass: string) => {
    try {
      if (!/^[A-Za-z0-9_]{2,32}$/.test(userName)) {
        throw new Error('Use 2 to 32 letters, numbers or underscores');
      }
      setBusy(true);
      // The database creates the profile row from this username
      const { data, error } = await supabase.auth.signUp({
        email: usernameToEmail(userName),
        password: userPass,
        options: { data: { username: userName } }
      });
      if (error) throw error;
      if (!data.session || !data.user) {
        throw new Error('Turn off "Confirm email" in Supabase, then try again');
      }

      dispatch(signIn({ userId: data.user.id, userName }));
      createHashHistory.push('/dashboard');
    } catch (err) {
      setUserNameError(true);
      setUserNameErrorMsg((err as any).message || 'Could not create account');
    } finally {
      setBusy(false);
    }
  };

  // Handles login of account and calls sign in action
  const handleLoginAccount = async (userName: string, userPass: string) => {
    try {
      setBusy(true);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: usernameToEmail(userName),
        password: userPass
      });
      if (error) throw error;

      const userId = data.user!.id;
      const { data: profile } = await supabase
        .from('users')
        .select('username')
        .eq('id', userId)
        .maybeSingle();

      const user = { userId, userName: (profile && profile.username) || userName };
      dispatch(signIn(user));
      createHashHistory.push('/dashboard');
    } catch (err) {
      const message = (err as any).message || 'Invalid username or password';
      setUserNameError(true);
      setUserNameErrorMsg(message);
      setUserPassError(true);
      setUserPassErrorMsg(message);
    } finally {
      setBusy(false);
    }
  };

  // Renders options to Create or Login to account
  const renderMain = () => {
    return (
      <Slide direction={mainDirection} in={mainVisible} timeout={350} mountOnEnter unmountOnExit>
        <Grid container spacing={3} justify="center" alignItems="center">
          <Grid item sm={12} xs={12}>
            <Typography variant="h5" color="primary" align="center">
              Create an account, or sign in!
            </Typography>
          </Grid>
          <Grid item sm={6} xs={12}>
            <Card className="grid-card">
              <CardActionArea onClick={() => showCreateAccount()}>
                <CardContent>
                  <Typography variant="h5" color="primary" gutterBottom>
                    Create
                  </Typography>
                  <Typography variant="body1" paragraph>
                    Create a new account.
                  </Typography>
                  <CardMedia>
                    <GroupAdd className="modal-card-icon" />
                  </CardMedia>
                  <Button variant="contained" color="primary">
                    Create
                  </Button>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
          <Grid item sm={6} xs={12}>
            <Card className="grid-card">
              <CardActionArea onClick={() => showLoginAccount()}>
                <CardContent>
                  <Typography variant="h5" color="secondary" gutterBottom>
                    Login
                  </Typography>
                  <Typography variant="body1" paragraph>
                    Sign in to an existing account.
                  </Typography>
                  <CardMedia>
                    <Person className="modal-card-icon" />
                  </CardMedia>
                  <Button variant="contained" color="secondary">
                    Login{' '}
                  </Button>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        </Grid>
      </Slide>
    );
  };

  // Renders the form to create an account
  const renderCreateAccount = () => {
    return (
      <Slide direction={createDirection} in={createVisible} timeout={350} mountOnEnter unmountOnExit>
        <Grid container spacing={1} justify="center" alignItems="center">
          <Grid item xs={12}>
            <IconButton onClick={showMain}>
              <ArrowBack />
            </IconButton>
            <Typography variant="h5" color="primary" align="center">
              Create Account
            </Typography>
          </Grid>
          <Grid item xs={12} className="grid-textfield">
            <TextField
              id="username"
              label="Username"
              value={userName}
              error={userNameError}
              helperText={userNameErrorMsg}
              onChange={e => setUserName(e.target.value)}
              margin="dense"
              autoComplete="off"
              variant="outlined"
              onKeyPress={e =>
                handleKeyPress(e, () =>
                  handleOnSubmit(userName, userPass, () => handleCreateAccount(userName, userPass))
                )
              }
            />
          </Grid>
          <Grid item xs={12} className="grid-textfield">
            <TextField
              id="password"
              label="Password"
              type="password"
              value={userPass}
              error={userPassError}
              helperText={userPassErrorMsg}
              onChange={e => setUserPass(e.target.value)}
              margin="dense"
              autoComplete="off"
              variant="outlined"
              onKeyPress={e =>
                handleKeyPress(e, () =>
                  handleOnSubmit(userName, userPass, () => handleCreateAccount(userName, userPass))
                )
              }
            />
          </Grid>
          <Grid item xs={12} className="grid-button">
            <Button
              variant="contained"
              color="primary"
              disabled={busy}
              onClick={() => handleOnSubmit(userName, userPass, () => handleCreateAccount(userName, userPass))}
            >
              Create
            </Button>
          </Grid>
        </Grid>
      </Slide>
    );
  };

  // Renders the form to login to account
  const renderLoginAccount = () => {
    return (
      <Slide direction={loginDirection} in={loginVisible} timeout={350} mountOnEnter unmountOnExit>
        <Grid container spacing={2} justify="center" alignItems="center">
          <Grid item xs={12}>
            <IconButton onClick={showMain}>
              <ArrowBack />
            </IconButton>
            <Typography variant="h5" color="primary" align="center">
              Login Account
            </Typography>
          </Grid>
          <Grid item xs={12} className="grid-textfield">
            <TextField
              id="username"
              label="Username"
              value={userName}
              error={userNameError}
              helperText={userNameErrorMsg}
              onChange={e => setUserName(e.target.value)}
              margin="dense"
              autoComplete="off"
              variant="outlined"
              onKeyPress={e =>
                handleKeyPress(e, () =>
                  handleOnSubmit(userName, userPass, () => handleLoginAccount(userName, userPass))
                )
              }
            />
          </Grid>
          <Grid item xs={12} className="grid-textfield">
            <TextField
              id="password"
              label="Password"
              type="password"
              value={userPass}
              error={userPassError}
              helperText={userPassErrorMsg}
              onChange={e => setUserPass(e.target.value)}
              margin="dense"
              autoComplete="off"
              variant="outlined"
              onKeyPress={e =>
                handleKeyPress(e, () =>
                  handleOnSubmit(userName, userPass, () => handleLoginAccount(userName, userPass))
                )
              }
            />
          </Grid>
          <Grid item xs={12} className="grid-button">
            <Button
              className="modal-login-button"
              variant="contained"
              color="primary"
              disabled={busy}
              onClick={() => handleOnSubmit(userName, userPass, () => handleLoginAccount(userName, userPass))}
            >
              Login
            </Button>
          </Grid>
        </Grid>
      </Slide>
    );
  };

  return (
    <div className="auth-wrapper">
      <Paper className="container-prompt">
        {renderMain()}
        {renderCreateAccount()}
        {renderLoginAccount()}
      </Paper>
    </div>
  );
}
