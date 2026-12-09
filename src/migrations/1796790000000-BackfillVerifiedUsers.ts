import { MigrationInterface, QueryRunner } from 'typeorm';

export class BackfillVerifiedUsers1796790000000 implements MigrationInterface {
    name = 'BackfillVerifiedUsers1796790000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        if (!(await queryRunner.hasTable('users'))
            || !(await queryRunner.hasColumn('users', 'isVerified'))
            || !(await queryRunner.hasColumn('users', 'verificationToken'))) {
            return;
        }
        await queryRunner.query(
            'UPDATE `users` SET `isVerified` = 1 WHERE `isVerified` = 0 AND `verificationToken` IS NULL'
        );
    }

    public async down(): Promise<void> {
        throw new Error('Cannot safely reverse the verified-user backfill');
    }
}
