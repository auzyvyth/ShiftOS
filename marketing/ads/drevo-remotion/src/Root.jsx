import React from 'react';
import { Composition } from 'remotion';
import { Ad } from './Ad';
import { FPS, W, H, DUR, sec } from './lib';
import { RenewalsAd, R_DUR } from './renewals/Renewals';
import { StudioBudget, SB_DUR } from './studio/StudioBudget';
import { StudioBrands, SBR_DUR } from './studio/StudioBrands';
import { StudioScene, SSC_DUR } from './studio/StudioScene';
import { DrevoLiveAd, LIVE_AD_DUR } from './studio/DrevoLiveAd';

export const Root = () => (
  <>
    <Composition id="DrevoAd-ms" component={Ad} durationInFrames={sec(DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'ms', audio: true }} />
    <Composition id="DrevoAd-en" component={Ad} durationInFrames={sec(DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'en', audio: true }} />
    <Composition id="Renewals-ms" component={RenewalsAd} durationInFrames={sec(R_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'ms' }} />
    <Composition id="Renewals-en" component={RenewalsAd} durationInFrames={sec(R_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'en' }} />
    <Composition id="StudioBudget-ms" component={StudioBudget} durationInFrames={sec(SB_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'ms' }} />
    <Composition id="StudioBudget-en" component={StudioBudget} durationInFrames={sec(SB_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'en' }} />
    <Composition id="StudioBrands-ms" component={StudioBrands} durationInFrames={sec(SBR_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'ms' }} />
    <Composition id="StudioBrands-en" component={StudioBrands} durationInFrames={sec(SBR_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'en' }} />
    <Composition id="StudioScene-ms" component={StudioScene} durationInFrames={sec(SSC_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'ms' }} />
    <Composition id="StudioScene-en" component={StudioScene} durationInFrames={sec(SSC_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'en' }} />
    <Composition id="DrevoLive-ms" component={DrevoLiveAd} durationInFrames={sec(LIVE_AD_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'ms' }} />
    <Composition id="DrevoLive-en" component={DrevoLiveAd} durationInFrames={sec(LIVE_AD_DUR)} fps={FPS} width={W} height={H} defaultProps={{ lang: 'en' }} />
  </>
);
