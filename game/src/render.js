// Mirage GP — everything on screen. A camera follows the player car; the renderer
// paints the desert, the canyon circuit with its curbs and start line, the cars with
// their skid marks and dust, and a HUD that stays off the road: lap, position,
// speed, times and a minimap. Title, countdown, pause and results screens too.
import { CAR, COLORS, RACERS, TRACK, VIEW, WORLD } from './config.js';
import { pointAt } from './track.js';
import { standings } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DONE = 'done';

function fmtTime(t) {
  if (t === null || t === undefined) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function fmtSpeed(pxPerSec) {
  return Math.round(pxPerSec * 0.42);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  // Pre-render the desert floor once: sand with speckles, dune shading and the
  // rocks and cacti, so the frame loop only paints the track and the cars.
  const ground = document.createElement('canvas');
  ground.width = WORLD.width;
  ground.height = WORLD.height;
  const g = ground.getContext('2d');
  g.fillStyle = COLORS.sand;
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  for (let i = 0; i < 5200; i += 1) {
    const x = Math.random() * WORLD.width;
    const y = Math.random() * WORLD.height;
    g.fillStyle = Math.random() < 0.5 ? COLORS.sandDark : '#e8bc74';
    g.globalAlpha = 0.25 + Math.random() * 0.3;
    g.beginPath();
    g.arc(x, y, 1 + Math.random() * 3.5, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  function drawGroundDecor(decor) {
    for (const d of decor) {
      if (d.kind === 'rock') {
        g.fillStyle = COLORS.rock;
        g.beginPath();
        g.ellipse(d.x, d.y, d.size, d.size * 0.7, d.seed * 3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.beginPath();
        g.ellipse(d.x - d.size * 0.2, d.y - d.size * 0.25, d.size * 0.5, d.size * 0.3, d.seed * 3, 0, Math.PI * 2);
        g.fill();
      } else {
        g.strokeStyle = COLORS.cactus;
        g.lineWidth = 5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(d.x, d.y + d.size);
        g.lineTo(d.x, d.y - d.size);
        g.moveTo(d.x, d.y - d.size * 0.2);
        g.lineTo(d.x - d.size * 0.55, d.y - d.size * 0.1);
        g.moveTo(d.x, d.y - d.size * 0.45);
        g.lineTo(d.x + d.size * 0.55, d.y - d.size * 0.35);
        g.stroke();
      }
    }
  }

  function tracePath(track) {
    ctx.beginPath();
    track.points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    });
    ctx.closePath();
  }

  function drawTrack(track, pads) {
    // Asphalt bed.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.asphaltEdge;
    ctx.lineWidth = TRACK.halfWidth * 2 + 10;
    tracePath(track);
    ctx.stroke();
    ctx.strokeStyle = COLORS.asphalt;
    ctx.lineWidth = TRACK.halfWidth * 2;
    tracePath(track);
    ctx.stroke();
    // Red/white curbs on the outer edge.
    ctx.setLineDash([26, 26]);
    ctx.strokeStyle = COLORS.curbRed;
    ctx.lineWidth = 7;
    tracePath(track);
    ctx.stroke();
    ctx.setLineDash([26, 26]);
    ctx.lineDashOffset = 26;
    ctx.strokeStyle = COLORS.curbWhite;
    ctx.lineWidth = 7;
    tracePath(track);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    // Centre dashed line.
    ctx.setLineDash([18, 30]);
    ctx.strokeStyle = COLORS.centreLine;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55;
    tracePath(track);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // Start/finish: a checkered band across the track at sample 0.
    const [sx, sy] = pointAt(track, 0);
    const h = track.headings[0];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    const ax = Math.cos(h);
    const ay = Math.sin(h);
    for (let r = -3; r < 3; r += 1) {
      for (let c = -1; c < 2; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f2e8';
        const cx = sx + nx * r * 20 + ax * c * 10;
        const cy = sy + ny * r * 20 + ay * c * 10;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(h);
        ctx.fillRect(-10, -10, 20, 20);
        ctx.restore();
      }
    }
    // Boost pads glow where they sit.
    for (const pad of pads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.globalAlpha = 0.35 + pad.lit * 0.6;
      ctx.fillStyle = COLORS.boost;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#062a26';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BOOST', 0, 0);
      ctx.restore();
    }
  }

  function drawCar(car, spec) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2 + 2, -CAR.width / 2 + 3, CAR.length, CAR.width, 6);
    ctx.fill();
    // Body.
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
    ctx.fill();
    ctx.fillStyle = spec.dark;
    ctx.fillRect(-CAR.length / 2 + 2, -CAR.width / 2, 4, CAR.width);
    // Cockpit and spoiler.
    ctx.fillStyle = '#1b2430';
    ctx.beginPath();
    ctx.roundRect(-4, -6, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = spec.dark;
    ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 2, 4, CAR.width + 4);
    // Number.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(spec.number), 8, 0);
    ctx.restore();
  }

  function drawSkids(skids) {
    ctx.strokeStyle = 'rgba(20,16,12,0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const s of skids) {
      ctx.globalAlpha = Math.min(0.55, s.life * 0.55);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawDust(dust) {
    for (const d of dust) {
      ctx.globalAlpha = d.life * 0.4;
      ctx.fillStyle = '#e8c98f';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSparks(sparks) {
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / 0.4);
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  function drawMinimap(race) {
    const mw = 220;
    const mh = 148;
    const mx = VIEW.width - mw - 16;
    const my = 16;
    ctx.save();
    ctx.fillStyle = COLORS.hudBg;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    ctx.strokeStyle = '#f5f2e8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    race.track.points.forEach((p, i) => {
      const px = mx + p[0] * sx;
      const py = my + p[1] * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const racer of race.racers) {
      ctx.fillStyle = racer.spec.color;
      ctx.beginPath();
      ctx.arc(mx + racer.car.x * sx, my + racer.car.y * sy, racer === race.racers[0] ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(race, screen) {
    const player = race.racers[0];
    const pos = standings(race).indexOf(player) + 1;
    const lap = Math.min(player.lap, TRACK.laps);
    ctx.save();
    // Top-left: lap and position.
    ctx.fillStyle = COLORS.hudBg;
    ctx.beginPath();
    ctx.roundRect(16, 16, 250, 92, 10);
    ctx.fill();
    ctx.fillStyle = COLORS.hudText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`LAP ${lap}/${TRACK.laps}`, 30, 26);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = COLORS.hudAccent;
    ctx.fillText(`${pos}${pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'} / ${race.racers.length}`, 30, 62);
    // Top-centre: speed.
    ctx.fillStyle = COLORS.hudBg;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 110, 16, 220, 92, 10);
    ctx.fill();
    ctx.fillStyle = COLORS.hudText;
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(String(fmtSpeed(player.car.speed)), VIEW.width / 2, 26);
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = COLORS.hudAccent;
    ctx.fillText('KM/H', VIEW.width / 2, 76);
    // Bottom-left: times.
    ctx.fillStyle = COLORS.hudBg;
    ctx.beginPath();
    ctx.roundRect(16, VIEW.height - 96, 250, 80, 10);
    ctx.fill();
    ctx.fillStyle = COLORS.hudText;
    ctx.textAlign = 'left';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`TIME  ${fmtTime(race.raceTime)}`, 30, VIEW.height - 84);
    ctx.fillText(`BEST  ${fmtTime(race.bestLap)}`, 30, VIEW.height - 54);
    if (player.car.boost > 0) {
      ctx.fillStyle = COLORS.boost;
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('BOOST!', 30, VIEW.height - 24);
    }
    if (race.messageT > 0) {
      ctx.globalAlpha = Math.min(1, race.messageT);
      ctx.fillStyle = COLORS.hudAccent;
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(race.message, VIEW.width / 2, 140);
      ctx.globalAlpha = 1;
    }
    // Countdown numbers.
    if (screen === SCREEN_PLAY && race.phase === 'countdown') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 120px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(race.countdown), VIEW.width / 2, VIEW.height / 2 - 90);
    }
    drawMinimap(race);
    ctx.restore();
  }

  function drawTitle(race) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 6, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb03a';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('MIRAGE GP', VIEW.width / 2, 150);
    ctx.fillStyle = '#f5f2e8';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('CANYON CIRCUIT  •  3 LAPS  •  6 RACERS', VIEW.width / 2, 250);
    ctx.font = '20px sans-serif';
    ctx.fillText('Arrow keys or WASD to drive  •  brake early for the hairpin', VIEW.width / 2, 300);
    ctx.fillText('Green BOOST pads kick you forward  •  sand slows you down', VIEW.width / 2, 332);
    ctx.fillStyle = '#ffb03a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Press SPACE or click to start', VIEW.width / 2, 420);
    ctx.fillStyle = '#f5f2e8';
    ctx.font = '18px sans-serif';
    ctx.fillText('P pause   •   M mute', VIEW.width / 2, 470);
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 6, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#f5f2e8';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 20);
    ctx.font = '22px sans-serif';
    ctx.fillText('Press P or SPACE to resume', VIEW.width / 2, VIEW.height / 2 + 30);
    ctx.restore();
  }

  function drawResults(race) {
    const order = standings(race);
    const player = race.racers[0];
    const pos = order.indexOf(player) + 1;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 6, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb03a';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(pos === 1 ? 'YOU WIN!' : `FINISHED ${pos}${pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}`, VIEW.width / 2, 110);
    ctx.fillStyle = '#f5f2e8';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`Your time ${fmtTime(player.finishTime)}   •   Best lap ${fmtTime(race.bestLap)}`, VIEW.width / 2, 160);
    const top = VIEW.height / 2 - 110;
    order.forEach((racer, i) => {
      const y = top + i * 44;
      ctx.fillStyle = racer === player ? COLORS.hudAccent : '#f5f2e8';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}.  ${racer.spec.name}  #${racer.spec.number}`, VIEW.width / 2 - 220, y);
      ctx.textAlign = 'right';
      ctx.fillText(fmtTime(racer.finishTime), VIEW.width / 2 + 220, y);
    });
    ctx.fillStyle = '#ffb03a';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press SPACE to race again', VIEW.width / 2, top + order.length * 44 + 30);
    ctx.restore();
  }

  let decorDrawn = false;

  return {
    draw(race, screen) {
      const player = race.racers[0];
      if (!decorDrawn) {
        drawGroundDecor(race.decor);
        decorDrawn = true;
      }
      // Camera follows the player, clamped to the world.
      const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, player.car.x - VIEW.width / 2));
      const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, player.car.y - VIEW.height / 2));
      ctx.save();
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.translate(-camX, -camY);
      ctx.drawImage(ground, 0, 0);
      drawTrack(race.track, race.pads);
      drawSkids(race.skids);
      drawDust(race.dust);
      drawSparks(race.sparks);
      // Draw the back markers first so the player sits on top.
      const order = [...race.racers].sort((a, b) => b.total - a.total);
      for (const racer of order) drawCar(racer.car, racer.spec);
      ctx.restore();

      // Speed lines at high speed.
      const speedNorm = Math.min(1, player.car.speed / CAR.maxSpeed);
      if (speedNorm > 0.75 && screen === SCREEN_PLAY) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 10; i += 1) {
          const y = ((i * 97 + performance.now() * 0.9) % VIEW.height);
          const x = (i * 211) % VIEW.width;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 40 * speedNorm, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (screen === SCREEN_TITLE) drawTitle(race);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_DONE) drawResults(race);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(race, screen);
    },
  };
}
