export type EquipmentCategory = 'Electrical' | 'Mechanical' | 'Other';

export type EquipmentStatus = 'Active' | 'Under Maintenance' | 'Inactive';

export type StatusFilter = 'All' | EquipmentStatus;

export type CategoryFilter = 'All' | EquipmentCategory;

export interface Equipment {
  id: string;
  name: string;
  serialNumber: string;
  category: EquipmentCategory;
  status: EquipmentStatus;
  location: string;
  createdAt: string;
}

export interface EquipmentFormValues {
  name: string;
  serialNumber: string;
  category: EquipmentCategory;
  status: EquipmentStatus;
  location: string;
}

export type EquipmentFieldErrors = Partial<
  Record<keyof EquipmentFormValues, string>
>;

export interface FeedbackBanner {
  id: number;
  type: 'success' | 'error';
  message: string;
}
