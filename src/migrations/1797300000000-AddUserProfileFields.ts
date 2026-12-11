import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

const profileColumns = [
    new TableColumn({ name: 'gender', type: 'varchar', length: '40', isNullable: true }),
    new TableColumn({ name: 'phoneNumber', type: 'varchar', length: '30', isNullable: true }),
    new TableColumn({ name: 'bio', type: 'varchar', length: '500', isNullable: true }),
    new TableColumn({ name: 'statusMessage', type: 'varchar', length: '120', isNullable: true }),
];

export class AddUserProfileFields1797300000000 implements MigrationInterface {
    name = 'AddUserProfileFields1797300000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const column of profileColumns) {
            if (!(await queryRunner.hasColumn('users', column.name))) {
                await queryRunner.addColumn('users', column);
            }
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const column of [...profileColumns].reverse()) {
            if (await queryRunner.hasColumn('users', column.name)) {
                await queryRunner.dropColumn('users', column.name);
            }
        }
    }
}
