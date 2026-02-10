
export interface DockerContainer {
  id: string;
  name: string;
  status: string;
  image: string;
}

export interface SystemStats {
  cpu_percent: number;
  ram_percent: number;
  disk_percent: number;
  os_info: string;
  containers: DockerContainer[];
}

export interface HistoryPoint {
  time: string;
  cpu: number;
  ram: number;
}

export interface TerminalLog {
  id: string;
  timestamp: string;
  type: 'info' | 'warn' | 'error' | 'success';
  message: string;
}
