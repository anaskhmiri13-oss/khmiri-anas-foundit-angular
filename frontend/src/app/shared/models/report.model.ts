export type ReportType = 'LOST' | 'FOUND';

export interface Report {
  id: number;
  title: string;
  description: string;
  category: string;
  type: ReportType;
  location: string;
  date: string;
  icon: string;
}
