'use client';

import Avatar, { type AvatarProps } from '@/components/Avatar';
import { useAuth } from '@/providers/AuthProvider';

export default function UserAvatar(props: Pick<AvatarProps, 'size' | 'className'>) {
  const { user } = useAuth();
  return <Avatar {...props} name={user?.name || user?.email || 'Account'} src={user?.profilePic} />;
}
