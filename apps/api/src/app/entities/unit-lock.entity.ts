import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Who is editing a unit (#87): one row per unit, held by one session. The session that holds the row
 * may write to the unit; another session may take the row once the holder has been inactive for longer
 * than the active phase of a session (see `UnitLockService`). The row goes with its unit and with its
 * {@link UserSession}, so a logout releases it.
 */
@Entity({ name: 'unit_lock' })
export class UnitLock {
  @PrimaryColumn({ name: 'unit_id' })
  unitId: number;

  @Column({ name: 'user_id' })
  userId: number;

  @Column({ name: 'session_id' })
  sessionId: string;

  @Column({ name: 'acquired_at', type: 'timestamptz' })
  acquiredAt: Date;
}
