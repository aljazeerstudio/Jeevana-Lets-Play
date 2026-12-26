export interface PeoplePage<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Trainer {
  id: string;
  name: string;
  gender: string;
  profileImage: string | null;
  specialization: string;
  trainingCategories: string[];
  experienceYears: number;
  description: string;
}

export interface Player {
  id: string;
  name: string;
  gender: string;
  profileImage: string | null;
  primarySport: string;
  preferredSports: string[];
  experienceYears: number;
  skillLevel: string;
  description: string;
}

export interface TrainerMessage {
  id: string;
  senderType: "user" | "trainer";
  message: string;
  createdAt: string;
}
