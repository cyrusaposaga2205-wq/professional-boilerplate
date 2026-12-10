import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from "typeorm";
import { User } from "./User";

export type TaskStatus = 'todo' | 'in-progress' | 'done';

@Entity("tasks")
export class Task {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ length: 255 })
    title!: string;

    @Column({ type: 'text', nullable: true })
    description!: string | null;

    @Column({ length: 20, default: 'todo' })
    status!: TaskStatus;

    @Column({ length: 20, default: 'medium' })
    priority!: string;

    @Column({ type: 'date' })
    dueDate!: string | null;

    // 👇 The foreign key column
    @Column({ type: 'int', nullable: true })
    assignedToId!: number | null;

    @Column({ type: 'int', nullable: true })
    createdById!: number | null;

    // 👇 The relation that uses that foreign key
    @ManyToOne(() => User, user => user.tasks, { onDelete: 'SET NULL' })
    @JoinColumn({ name: "assignedToId" })
    assignedTo!: User | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @Column({ nullable: true })
    attachmentUrl!: string;
}
