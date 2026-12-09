import { MigrationInterface, QueryRunner, TableColumn, TableIndex } from "typeorm";

export class AddEmailVerificationFields1795532870095 implements MigrationInterface {
    name = 'AddEmailVerificationFields1795532870095'

    public async up(queryRunner: QueryRunner): Promise<void> {
        if (!(await queryRunner.hasTable('users'))) return;

        const columns = [
            new TableColumn({ name: 'isVerified', type: 'tinyint', isNullable: false, default: 0 }),
            new TableColumn({ name: 'verificationToken', type: 'varchar', length: '255', isNullable: true }),
            new TableColumn({ name: 'verificationTokenExpiry', type: 'datetime', isNullable: true }),
            new TableColumn({ name: 'resetPasswordToken', type: 'varchar', length: '255', isNullable: true }),
            new TableColumn({ name: 'resetPasswordExpiry', type: 'datetime', isNullable: true }),
        ];

        for (const column of columns) {
            if (!(await queryRunner.hasColumn('users', column.name))) {
                await queryRunner.addColumn('users', column);
            }
        }

        await this.ensureUniqueIndex(queryRunner, 'verificationToken', 'IDX_945333aaddfc5b9021b2ee94d5');
        await this.ensureUniqueIndex(queryRunner, 'resetPasswordToken', 'IDX_4e8c8c78bc87861c7fb6b44bd3');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        if (!(await queryRunner.hasTable('users'))) return;
        const table = await queryRunner.getTable('users');
        if (!table) return;

        for (const column of ['isVerified', 'verificationToken', 'verificationTokenExpiry', 'resetPasswordToken', 'resetPasswordExpiry']) {
            if (!table.findColumnByName(column)) continue;
            const populatedCondition = column === 'isVerified'
                ? `\`${column}\` <> 0`
                : `\`${column}\` IS NOT NULL`;
            const [result] = await queryRunner.query(
                `SELECT COUNT(*) AS count FROM \`users\` WHERE ${populatedCondition}`
            );
            if (Number(result.count) > 0) {
                throw new Error(`Cannot safely drop populated users.${column} data`);
            }
        }

        await this.dropColumnIfExists(queryRunner, 'resetPasswordExpiry');
        await this.dropIndexIfExists(queryRunner, 'IDX_4e8c8c78bc87861c7fb6b44bd3');
        await this.dropColumnIfExists(queryRunner, 'resetPasswordToken');
        await this.dropColumnIfExists(queryRunner, 'verificationTokenExpiry');
        await this.dropIndexIfExists(queryRunner, 'IDX_945333aaddfc5b9021b2ee94d5');
        await this.dropColumnIfExists(queryRunner, 'verificationToken');
        await this.dropColumnIfExists(queryRunner, 'isVerified');
    }

    private async ensureUniqueIndex(queryRunner: QueryRunner, columnName: string, indexName: string): Promise<void> {
        const table = await queryRunner.getTable('users');
        if (table?.indices.some(index => index.isUnique && index.columnNames.length === 1 && index.columnNames[0] === columnName)) {
            return;
        }

        const [duplicates] = await queryRunner.query(
            `SELECT COUNT(*) AS count FROM (SELECT \`${columnName}\` FROM \`users\` WHERE \`${columnName}\` IS NOT NULL GROUP BY \`${columnName}\` HAVING COUNT(*) > 1) AS duplicates`
        );
        if (Number(duplicates.count) > 0) {
            throw new Error(`Cannot create unique index ${indexName}; duplicate ${columnName} values exist`);
        }

        await queryRunner.createIndex('users', new TableIndex({
            name: indexName,
            columnNames: [columnName],
            isUnique: true,
        }));
    }

    private async dropColumnIfExists(queryRunner: QueryRunner, columnName: string): Promise<void> {
        if (await queryRunner.hasColumn('users', columnName)) {
            await queryRunner.dropColumn('users', columnName);
        }
    }

    private async dropIndexIfExists(queryRunner: QueryRunner, indexName: string): Promise<void> {
        const table = await queryRunner.getTable('users');
        const index = table?.indices.find(candidate => candidate.name === indexName);
        if (index) await queryRunner.dropIndex('users', index);
    }
}