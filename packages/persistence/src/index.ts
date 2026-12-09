// Port only: no database is connected and no migrations run in this milestone.
export interface DatabaseConnection {
  ping(): Promise<void>;
  close(): Promise<void>;
}
