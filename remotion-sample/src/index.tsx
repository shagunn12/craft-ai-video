import React from 'react';
import {Composition,registerRoot} from 'remotion';
import {Video} from './Video';
import {durationInFrames,FPS} from './timeline';
const Root:React.FC=()=> <Composition id="PuddleMale" component={Video} width={1080} height={1920} fps={FPS} durationInFrames={durationInFrames}/>;
registerRoot(Root);
