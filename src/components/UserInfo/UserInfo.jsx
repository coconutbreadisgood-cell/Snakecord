import React from 'react';
import { useSelector } from 'react-redux';
import { Card, Typography, makeStyles, Button } from '@material-ui/core';
import { openDmByName } from '../../lib/dm';

const useStyle = makeStyles(theme => ({
  card: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    textAlign: 'center',
    width: 250,
    background: '#2f3136'
  },
  cardHeader: {
    background: '#202225',
    width: '100%'
  },
  image: {
    marginTop: '1em',
    marginBottom: '8px'
  }
}));

export default function UserInfo(props) {
  const { userName, setUserInfoVisible } = props;
  const me = useSelector(state => state.user.userName);
  const classes = useStyle();

  return (
    <Card className={classes.card}>
      <div className={classes.cardHeader}>
        <img src={process.env.PUBLIC_URL + "/user.png"} alt="user-icon" className={classes.image} />
        <Typography variant='body1' gutterBottom>{userName}</Typography>
      </div>
      {userName !== me && (
        <Button
          onClick={() => {
            setUserInfoVisible(false);
            void openDmByName(userName);
          }}
        >
          Message
        </Button>
      )}
    </Card>
  )
}
