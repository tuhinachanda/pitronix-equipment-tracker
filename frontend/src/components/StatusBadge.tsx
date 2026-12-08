import React from 'react';
import { EquipmentStatus } from '../types/equipment';
import { CheckCircleIcon, PauseCircleIcon, WrenchIcon } from './Icons';

interface StatusBadgeProps {
  status: EquipmentStatus;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  if (status === 'Active') {
    return (
      <span className="status-badge status-active">
        <CheckCircleIcon className="status-icon" />
        <span>Active</span>
      </span>
    );
  }

  if (status === 'Under Maintenance') {
    return (
      <span className="status-badge status-maintenance">
        <WrenchIcon className="status-icon" />
        <span>Under Maintenance</span>
      </span>
    );
  }

  return (
    <span className="status-badge status-inactive">
      <PauseCircleIcon className="status-icon" />
      <span>Inactive</span>
    </span>
  );
};
