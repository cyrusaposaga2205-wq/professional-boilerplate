import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from "typeorm";
import { Task } from "./Task";

@Entity("users")
export class User {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ length: 100 })
    name!: string;

    @Column({ length: 100, unique: true })
    email!: string;

    @Column({ length: 255 })
    password!: string;

    @Column({ type: 'varchar', length: 20, default: 'user' })
    role!: 'user' | 'admin';

    @Column({ type: 'tinyint', default: 1 })
    isActive!: boolean;

    @Column({ type: 'tinyint', default: 0 })
    isVerified!: boolean;

    @Column({ type: 'int', nullable: true })
    age!: number;

    @Column({ type: 'varchar', length: 40, nullable: true })
    gender!: string | null;

    @Column({ type: 'varchar', length: 30, nullable: true })
    phoneNumber!: string | null;

    @Column({ type: 'varchar', length: 500, nullable: true })
    bio!: string | null;

    @Column({ type: 'varchar', length: 120, nullable: true })
    statusMessage!: string | null;

    @Column({ type: 'varchar', length: 255, nullable: true })
    verificationToken!: string | null;

    @Column({ type: 'datetime', nullable: true })
    verificationTokenExpiry!: Date | null;

    @Column({ type: 'varchar', length: 255, nullable: true })
    resetPasswordToken!: string | null;

    @Column({ type: 'datetime', nullable: true })
    resetPasswordExpiry!: Date | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @OneToMany(() => Task, task => task.assignedTo)
    tasks!: Task[];
}
