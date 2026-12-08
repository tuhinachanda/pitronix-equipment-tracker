import React from 'react';
import { EquipmentCategory } from '../types/equipment';
import { BoltIcon, CogIcon, TagIcon } from './Icons';

interface CategoryBadgeProps {
  category: EquipmentCategory;
}

const CATEGORY_META: Record<
  EquipmentCategory,
  { className: string; Icon: React.FC<{ className?: string }> }
> = {
  Electrical: {
    className: 'category-badge category-electrical',
    Icon: BoltIcon,
  },
  Mechanical: {
    className: 'category-badge category-mechanical',
    Icon: CogIcon,
  },
  Other: {
    className: 'category-badge category-other',
    Icon: TagIcon,
  },
};

export const CategoryBadge: React.FC<CategoryBadgeProps> = ({ category }) => {
  const { className, Icon } = CATEGORY_META[category];
  return (
    <span className={className}>
      <Icon className="category-icon" />
      <span>{category}</span>
    </span>
  );
};
