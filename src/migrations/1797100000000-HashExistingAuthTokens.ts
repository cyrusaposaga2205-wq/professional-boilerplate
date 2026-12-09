import { MigrationInterface, QueryRunner } from 'typeorm';

export class HashExistingAuthTokens1797100000000 implements MigrationInterface {
    name = 'HashExistingAuthTokens1797100000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        if (!(await queryRunner.hasTable('users'))) return;

        for (const column of ['verificationToken', 'resetPasswordToken']) {
            if (await queryRunner.hasColumn('users', column)) {
                await queryRunner.query(
                    `UPDATE \`users\` SET \`${column}\` = SHA2(\`${column}\`, 256) WHERE \`${column}\` IS NOT NULL`
                );
            }
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        if (!(await queryRunner.hasTable('users'))) return;

        for (const [tokenColumn, expiryColumn] of [
            ['verificationToken', 'verificationTokenExpiry'],
            ['resetPasswordToken', 'resetPasswordExpiry'],
        ]) {
            if (
                await queryRunner.hasColumn('users', tokenColumn)
                && await queryRunner.hasColumn('users', expiryColumn)
            ) {
                await queryRunner.query(
                    `UPDATE \`users\` SET \`${tokenColumn}\` = NULL, \`${expiryColumn}\` = NULL WHERE \`${tokenColumn}\` IS NOT NULL`
                );
            }
        }
    }
}
