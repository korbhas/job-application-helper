export interface TailoringRequest {
  company: string;
  role: string;
  jobDescription: string;
}

export interface ProjectSelection {
  projectName: string;
  bulletIndices: number[];
}

export interface TailoringResult {
  projectSelection: ProjectSelection[];
  emphasizedSkills: string[];
  summaryLine: string;
  coverLetterBody: string;
}
