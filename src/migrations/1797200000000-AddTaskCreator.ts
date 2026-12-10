import { MigrationInterface, QueryRunner, TableColumn, TableForeignKey, TableIndex } from 'typeorm';

const CREATOR_FOREIGN_KEY = 'FK_tasks_createdById_users_id';
const CREATOR_INDEX = 'IDX_tasks_createdById';

export class AddTaskCreator1797200000000 implements MigrationInterface {
    name = 'AddTaskCreator1797200000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        if (!(await queryRunner.hasColumn('tasks', 'createdById'))) {
            await queryRunner.addColumn('tasks', new TableColumn({
                name: 'createdById',
                type: 'int',
                isNullable: true,
            }));
        }

        const table = await queryRunner.getTable('tasks');
        const creatorForeignKey = table?.foreignKeys.find(key =>
            key.columnNames.length === 1
            && key.columnNames[0] === 'createdById'
            && key.referencedTableName === 'users'
            && key.referencedColumnNames[0] === 'id'
        );
        if (!creatorForeignKey) {
            if (table?.foreignKeys.some(key => key.columnNames.includes('createdById'))) {
                throw new Error('An incompatible foreign key already exists for tasks.createdById');
            }
            await queryRunner.createForeignKey('tasks', new TableForeignKey({
                name: CREATOR_FOREIGN_KEY,
                columnNames: ['createdById'],
                referencedTableName: 'users',
                referencedColumnNames: ['id'],
                onDelete: 'SET NULL',
            }));
        }

        const refreshedTable = await queryRunner.getTable('tasks');
        if (!refreshedTable?.indices.some(index => !index.isUnique && index.columnNames[0] === 'createdById')) {
            await queryRunner.createIndex('tasks', new TableIndex({
                name: CREATOR_INDEX,
                columnNames: ['createdById'],
            }));
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        const table = await queryRunner.getTable('tasks');
        const creatorForeignKey = table?.foreignKeys.find(key => key.columnNames.includes('createdById'));
        if (creatorForeignKey) await queryRunner.dropForeignKey('tasks', creatorForeignKey);

        const refreshedTable = await queryRunner.getTable('tasks');
        const creatorIndex = refreshedTable?.indices.find(index => index.columnNames[0] === 'createdById');
        if (creatorIndex) await queryRunner.dropIndex('tasks', creatorIndex);

        if (await queryRunner.hasColumn('tasks', 'createdById')) {
            await queryRunner.dropColumn('tasks', 'createdById');
        }
    }
}
