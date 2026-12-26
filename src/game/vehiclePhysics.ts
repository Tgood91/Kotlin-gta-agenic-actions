import type { Downtown } from './downtown';
import { BoxCollider } from './maps';
import { UpgradeKey, VehicleSpec } from './types';

export interface VehicleInput {
  throttle: number; // -1..1 (W=+1, S=-1)
  steer: number; // -1..1 (A=+1 left, D=-1 right)
  handbrake: boolean; // Space
  boost: boolean; // Shift
}

export interface DriftBankEvent {
  points: number;
  multiplier: number;
  cashEarned: number;
  peakAngleDeg: number;
  durationSec: number;
}

export interface VehiclePhysicsResult {
  collided: boolean;
  impactSpeed: number;
  driftBanked: DriftBankEvent | null;
  driftLost: boolean;
  comboTierUp: number | null; // fires when multiplier climbs to a new tier
  skidIntensity: number; // 0..1 for skid marks & tire dust
  isBoosting: boolean;
}

export class VehiclePhysicsController {
  public x = 0;
  public z = 0;
  public vx = 0;
  public vz = 0;
  public heading = 0; // radians; 0 = facing -Z (North)
  public steerAngle = 0; // visual front wheel angle
  public wheelSpin = 0;
  public bodyRoll = 0;
  public bodyPitch = 0;

  public nitro = 100;
  public speed = 0;
  public forwardSpeed = 0;
  public lateralSpeed = 0;

  // Drift angle & duration combo state
  public isDrifting = false;
  public driftAngleDeg = 0;
  public driftDuration = 0;
  public peakDriftAngleDeg = 0;
  public driftScore = 0;
  public driftMultiplier = 1;
  public driftGraceTimer = 0; // seconds left before current combo banks cleanly
  public readonly maxDriftGrace = 1.65;

  public reset(x: number, z: number, heading = 0): void {
    this.x = x;
    this.z = z;
    this.vx = 0;
    this.vz = 0;
    this.heading = heading;
    this.steerAngle = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.nitro = 100;
    this.speed = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.clearDriftState();
  }

  private clearDriftState(): void {
    this.isDrifting = false;
    this.driftAngleDeg = 0;
    this.driftDuration = 0;
    this.peakDriftAngleDeg = 0;
    this.driftScore = 0;
    this.driftMultiplier = 1;
    this.driftGraceTimer = 0;
  }

  public step(
    dt: number,
    input: VehicleInput,
    spec: VehicleSpec,
    upgrades: Record<UpgradeKey, number>,
    colliders: BoxCollider[],
    riverBands: Array<{ z: number; halfWidth: number; bridgeXs: number[] }>,
    worldRadius: number,
    city?: Downtown,
  ): VehiclePhysicsResult {
    const engineMult = 1 + (upgrades.engine - 1) * 0.08;
    const tireMult = 1 + (upgrades.tires - 1) * 0.15;
    const nitroMult = 1 + (upgrades.nitro - 1) * 0.18;

    const maxSpeed = spec.topSpeed * engineMult;
    const accelRate = spec.accel * engineMult;

    // Forward & Right unit vectors in XZ plane (heading=0 points toward -Z)
    const fx = -Math.sin(this.heading);
    const fz = -Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);

    // Decompose current world velocity into forward & lateral components
    let vForward = this.vx * fx + this.vz * fz;
    let vLateral = this.vx * rx + this.vz * rz;

    // Turbo boost handling
    const wantsBoost = input.boost && this.nitro > 4 && input.throttle >= 0;
    const isBoosting = wantsBoost && (vForward > 2 || input.throttle > 0);
    if (isBoosting) {
      this.nitro = Math.max(0, this.nitro - (34 / nitroMult) * dt);
    } else {
      const passiveRegen = this.isDrifting ? 22 * nitroMult : 7 * nitroMult;
      this.nitro = Math.min(100, this.nitro + passiveRegen * dt);
    }

    const activeMaxSpeed = isBoosting ? maxSpeed * 1.32 : maxSpeed;
    const activeAccel = isBoosting ? accelRate * 1.65 : accelRate;

    // Acceleration, braking & reverse
    if (input.throttle > 0) {
      if (vForward < -1) {
        // Strong braking from reverse
        vForward += activeAccel * 2.4 * input.throttle * dt;
      } else {
        vForward += activeAccel * input.throttle * dt;
      }
    } else if (input.throttle < 0) {
      if (vForward > 1.5) {
        // Responsive braking when moving forward
        vForward += activeAccel * 2.5 * input.throttle * dt;
      } else {
        // Reverse gear (capped at 42% of top speed)
        vForward += activeAccel * 0.65 * input.throttle * dt;
        vForward = Math.max(vForward, -maxSpeed * 0.42);
      }
    } else {
      // Natural engine braking & rolling drag
      const drag = Math.exp(-1.55 * dt);
      vForward *= drag;
      if (Math.abs(vForward) < 0.12) vForward = 0;
    }

    // Handbrake slows forward speed slightly while kicking the tail wide
    if (input.handbrake && Math.abs(vForward) > 3) {
      vForward *= Math.exp(-0.55 * dt);
    }

    // Clamp top speed smoothly
    if (vForward > activeMaxSpeed) {
      vForward += (activeMaxSpeed - vForward) * Math.min(1, 5 * dt);
    }

    // Speed-sensitive steering response
    const speedNorm = Math.min(1, Math.abs(vForward) / 14);
    const reverseSign = vForward >= -0.2 ? 1 : -1;
    const driftSteerBonus = input.handbrake ? 1.38 : this.isDrifting ? 1.18 : 1.0;
    const turnRate = spec.handling * driftSteerBonus * speedNorm * reverseSign;

    if (Math.abs(input.steer) > 0.01 && Math.abs(vForward) > 0.4) {
      this.heading += input.steer * turnRate * dt;
      // Handbrake kick injects lateral slip for juicy Scandinavian flicks
      if (input.handbrake && Math.abs(vForward) > 8) {
        vLateral += -input.steer * 14.5 * spec.driftControl * dt;
      }
    }

    // Recompute forward/right basis after yaw change, preserving world momentum (creates real slip angle!)
    const nfx = -Math.sin(this.heading);
    const nfz = -Math.cos(this.heading);
    const nrx = Math.cos(this.heading);
    const nrz = -Math.sin(this.heading);

    // Reproject updated velocity
    const worldVx = fx * vForward + rx * vLateral;
    const worldVz = fz * vForward + rz * vLateral;
    vForward = worldVx * nfx + worldVz * nfz;
    vLateral = worldVx * nrx + worldVz * nrz;

    // Lateral tire grip: low lateral damping while handbrake/drifting, snappy recovery when straightening out
    const baseGrip = input.handbrake ? 1.55 : Math.abs(vLateral) > 5.5 ? 2.85 : 7.8;
    const lateralDamping = Math.exp(-baseGrip * (0.9 + spec.driftControl * 0.1) * dt);
    vLateral *= lateralDamping;

    // Clamp max sideways slide speed for clean control
    const maxLat = maxSpeed * 0.72;
    if (vLateral > maxLat) vLateral = maxLat;
    if (vLateral < -maxLat) vLateral = -maxLat;

    // Reconstruct final world velocity
    this.vx = nfx * vForward + nrx * vLateral;
    this.vz = nfz * vForward + nrz * vLateral;
    this.forwardSpeed = vForward;
    this.lateralSpeed = vLateral;
    this.speed = Math.hypot(this.vx, this.vz);

    // Integrate position
    const prevX = this.x;
    const prevZ = this.z;
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Visual wheel & chassis suspension feedback
    const targetSteer = input.steer * 0.48;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, 14 * dt);
    this.wheelSpin += vForward * dt * 2.1;

    const targetRoll = Math.max(-0.18, Math.min(0.18, vLateral * 0.014 + input.steer * speedNorm * 0.045));
    const targetPitch = Math.max(
      -0.09,
      Math.min(0.09, (isBoosting ? -0.075 : -input.throttle * 0.04) + (input.handbrake ? 0.035 : 0)),
    );
    this.bodyRoll += (targetRoll - this.bodyRoll) * Math.min(1, 10 * dt);
    this.bodyPitch += (targetPitch - this.bodyPitch) * Math.min(1, 10 * dt);

    // =========================================================================
    // COLLISION DETECTION (Buildings, Natural Perimeter, River Embankments)
    // =========================================================================
    let collided = false;
    let impactSpeed = 0;
    const carRadius = 1.65;

    // World mountain boundary clamp
    const distFromOrigin = Math.hypot(this.x, this.z);
    if (city) {
      const hit = city.resolve(this.x, this.z, prevX, prevZ, carRadius, true);
      if (hit.hit) {
        this.x = hit.x;
        this.z = hit.z;
        const vn = this.vx * hit.nx + this.vz * hit.nz;
        if (vn < 0) {
          impactSpeed = -vn;
          // Glancing hits slide along the wall; square ones take most of the speed.
          const keep = 1 - Math.min(0.4, -vn * 0.02);
          this.vx = (this.vx - 1.3 * vn * hit.nx) * keep;
          this.vz = (this.vz - 1.3 * vn * hit.nz) * keep;
          collided = -vn > 5.5;
        }
      }
    } else if (distFromOrigin > worldRadius) {
      const nx = this.x / distFromOrigin;
      const nz = this.z / distFromOrigin;
      this.x = nx * worldRadius;
      this.z = nz * worldRadius;
      const vn = this.vx * nx + this.vz * nz;
      if (vn > 0) {
        impactSpeed = Math.max(impactSpeed, vn);
        this.vx -= 1.45 * vn * nx;
        this.vz -= 1.45 * vn * nz;
        collided = vn > 5;
      }
    }

    // River embankment guard (allow driving across bridges)
    for (const band of riverBands) {
      if (Math.abs(this.z - band.z) < band.halfWidth + carRadius * 0.6) {
        const onBridge = band.bridgeXs.some((bx) => Math.abs(this.x - bx) < 6.4);
        if (!onBridge) {
          const sign = prevZ >= band.z ? 1 : -1;
          this.z = band.z + sign * (band.halfWidth + carRadius * 0.65);
          impactSpeed = Math.max(impactSpeed, Math.abs(this.vz));
          this.vz = sign * Math.abs(this.vz) * 0.35;
          collided = impactSpeed > 5;
        }
      }
    }

    // AABB building colliders
    for (const box of colliders) {
      const closestX = Math.max(box.minX, Math.min(this.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(this.z, box.maxZ));
      const dx = this.x - closestX;
      const dz = this.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < carRadius * carRadius) {
        const dist = Math.sqrt(distSq) || 0.001;
        let nx = dx / dist;
        let nz = dz / dist;
        if (distSq < 0.0001) {
          // Inside box fallback
          nx = this.x >= (box.minX + box.maxX) * 0.5 ? 1 : -1;
          nz = 0;
        }
        const overlap = carRadius - dist;
        this.x += nx * overlap;
        this.z += nz * overlap;

        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          impactSpeed = Math.max(impactSpeed, -vn);
          this.vx -= 1.4 * vn * nx;
          this.vz -= 1.4 * vn * nz;
          this.vx *= 0.72;
          this.vz *= 0.72;
          if (-vn > 5.5) collided = true;
        }
      }
    }

    // =========================================================================
    // DRIFT ANGLE & DURATION COMBO CALCULATION
    // =========================================================================
    let driftBanked: DriftBankEvent | null = null;
    let driftLost = false;
    let comboTierUp: number | null = null;

    // Slip angle between car heading and velocity direction (0..90 deg)
    const rawSlipRad = this.speed > 5.5 ? Math.atan2(Math.abs(vLateral), Math.max(2.0, Math.abs(vForward))) : 0;
    const slipDeg = (rawSlipRad * 180) / Math.PI;
    this.driftAngleDeg = slipDeg;

    const activelyDrifting = this.speed > 9.5 && slipDeg >= 13 && vForward > 2.5;
    const skidIntensity = activelyDrifting
      ? Math.min(1, (slipDeg - 10) / 36)
      : input.handbrake && this.speed > 6
        ? 0.55
        : 0;

    if (collided && impactSpeed > 11 && this.driftScore > 0) {
      // Heavy collision shatters the unbanked drift combo!
      this.clearDriftState();
      driftLost = true;
    } else if (activelyDrifting) {
      this.isDrifting = true;
      this.driftDuration += dt;
      this.peakDriftAngleDeg = Math.max(this.peakDriftAngleDeg, slipDeg);
      this.driftGraceTimer = this.maxDriftGrace;

      // Angle factor rewards steep controlled drifts (15 deg -> 65 deg)
      const angleFactor = Math.min(2.6, 0.55 + (slipDeg / 30) * 1.15);
      const speedFactor = Math.min(2.0, this.speed / 18);
      const pointsGain = 95 * angleFactor * speedFactor * dt;
      this.driftScore += pointsGain;

      // Combo multiplier escalates with sustained drift duration & score
      const prevMult = this.driftMultiplier;
      let nextMult = 1;
      if (this.driftDuration >= 11.0 || this.driftScore >= 2600) nextMult = 8;
      else if (this.driftDuration >= 8.0 || this.driftScore >= 1650) nextMult = 5;
      else if (this.driftDuration >= 5.2 || this.driftScore >= 950) nextMult = 4;
      else if (this.driftDuration >= 3.0 || this.driftScore >= 460) nextMult = 3;
      else if (this.driftDuration >= 1.35 || this.driftScore >= 160) nextMult = 2;

      this.driftMultiplier = nextMult;
      if (nextMult > prevMult) {
        comboTierUp = nextMult;
      }
    } else {
      this.isDrifting = false;
      if (this.driftScore > 0) {
        this.driftGraceTimer -= dt;
        if (this.driftGraceTimer <= 0) {
          const totalPoints = Math.round(this.driftScore * this.driftMultiplier);
          if (totalPoints >= 40) {
            const cashEarned = Math.max(10, Math.round(totalPoints * 0.14 * tireMult));
            driftBanked = {
              points: totalPoints,
              multiplier: this.driftMultiplier,
              cashEarned,
              peakAngleDeg: Math.round(this.peakDriftAngleDeg),
              durationSec: Number(this.driftDuration.toFixed(1)),
            };
          }
          this.clearDriftState();
        }
      }
    }

    return {
      collided,
      impactSpeed,
      driftBanked,
      driftLost,
      comboTierUp,
      skidIntensity,
      isBoosting,
    };
  }
}
