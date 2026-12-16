import fs from 'fs';
import os from 'os';
import path from 'path';
import Docker from 'dockerode';

const defaultSock = fs.existsSync('/var/run/docker.sock')
    ? '/var/run/docker.sock'
    : path.join(os.homedir(), '.docker/run/docker.sock');

const docker = new Docker({
    socketPath: process.env.DOCKER_SOCKET || defaultSock,
});

export default docker;
