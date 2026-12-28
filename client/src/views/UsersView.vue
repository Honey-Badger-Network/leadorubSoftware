<template>
    <PageHeader title="Пользователи" hide-eyebrow>
      <template #actions><el-button class="brand-button" @click="visibleModalCreateUser = true"><el-icon><Plus /></el-icon><span>Создать пользователя</span></el-button></template>
    </PageHeader>

    <PagePanel
        compact
    >
    <div class="user-filters">
      <el-input v-model="searchQuery" clearable placeholder="Поиск по имени или логину" class="user-search" />
      <el-select v-model="rankFilter" clearable placeholder="Все роли" class="rank-filter">
        <el-option v-for="rank in ranksNamesArray" :key="rank" :label="rank" :value="rank" />
      </el-select>
      <span class="users-count">Найдено: {{ filteredUsers.length }}</span>
    </div>
    <el-table :data="filteredUsers" class="users-table" table-layout="auto">

        <el-table-column label="Сотрудник" min-width="280" width="420">
            <template #default="{ row }">
                <div class="login-container">
                    <!-- сдесь apiBase для того чтобы если прод то дргуой или локалхост то тоже другой базоый АйПи будет -->
                    <!-- <img v-if="row.avatar" class="user-avatar" :src="`${apiBase}public/avatars/${row.avatar}`">
                    <el-icon v-if="!row.avatar" class="user-icon">
                        <User class="icon-self" />
                    </el-icon> -->
                    <el-avatar :size="32" :style="avatarStyle(row.name)">{{ getInitials(row.name) }}</el-avatar>
                    <div class="staff-info"><strong>{{ row.name }}</strong><span>{{ row.email }}</span></div>
                </div>
            </template>
        </el-table-column>

        <el-table-column prop="rankName" label="Роль" width="110">
            <template #default="{ row }">
                <el-tag :type="getTypeByRankName(row.rankName)" :class="{ 'admin-tag': row.rankName === 'admin' }" :effect="row.rankName === 'admin' ? 'light' : 'plain'" round>
                    {{ row.rankName }}
                </el-tag>
            </template>
        </el-table-column>
        <el-table-column label="Действия" width="120" align="right" header-align="right">
            <template #default="{ row }">
                <div class="user-actions">
                  <el-button circle aria-label="Редактировать пользователя" title="Редактировать" @click="editUser(row)">
                    <el-icon><Edit /></el-icon>
                  </el-button>
                  <el-button circle class="delete-user-button" aria-label="Удалить пользователя" title="Удалить" @click="confirmDeleteUser(row)">
                    <el-icon><Delete /></el-icon>
                  </el-button>
                </div>
            </template>
        </el-table-column>
    </el-table>
    </PagePanel>


    <el-dialog title="Создание пользователя" v-model="visibleModalCreateUser" width="470px" class="create-user-dialog">
        <el-form :model="newCreatedUser" label-position="top" class="create-user-form">
            <el-form-item label="Логин" prop="email"><el-input v-model="newCreatedUser.email" /></el-form-item>
            <el-form-item label="Имя" prop="name"><el-input v-model="newCreatedUser.name" /></el-form-item>
            <el-form-item label="Роль" prop="rankName">
              <el-select v-model="newCreatedUser.rankName"><el-option v-for="item in ranksNamesArray" :key="item" :value="item" :label="item" /></el-select>
            </el-form-item>
            <el-form-item label="Пароль" prop="password">
              <el-input v-model="newCreatedUser.password" :type="showCreatePassword ? 'text' : 'password'" autocomplete="new-password">
                <template #suffix>
                  <el-button text class="password-action" :aria-label="showCreatePassword ? 'Скрыть пароль' : 'Показать пароль'" @click="showCreatePassword = !showCreatePassword"><el-icon><View v-if="!showCreatePassword" /><Hide v-else /></el-icon></el-button>
                  <el-button text class="password-action" aria-label="Сгенерировать пароль" title="Сгенерировать пароль" @click="generatePassword"><el-icon><Refresh /></el-icon></el-button>
                </template>
              </el-input>
            </el-form-item>
        </el-form>
        <template #footer>
          <div class="dialog-footer">
            <el-button class="cancel-button" @click="visibleModalCreateUser = false">Отмена</el-button>
            <el-button class="brand-button" @click="createNewUser">Сохранить</el-button>
          </div>
        </template>
    </el-dialog>

    <el-dialog v-model="visibleDeleteConfirmation" title="Удалить пользователя?" width="420px">
      <p>Пользователь <strong>{{ userToDelete?.name || userToDelete?.email }}</strong> будет удалён.</p>
      <template #footer>
        <el-button @click="visibleDeleteConfirmation = false">Отмена</el-button>
        <el-button type="danger" @click="deleteUser">Удалить</el-button>
      </template>
    </el-dialog>


    <el-dialog title="Редактировать пользователя" v-model="isShowModalEditUser" width="470px" class="edit-user-dialog" @close="clearEditUser">
      <el-form v-if="editedUser" :model="editedUser" label-position="top" class="edit-user-form">
        <el-form-item label="Логин" prop="email">
          <el-input v-model="editedUser.email"></el-input>
        </el-form-item>
        <el-form-item label="Имя" prop="name">
          <el-input v-model="editedUser.name"></el-input>
        </el-form-item>
        <el-form-item label="Роль" prop="rankName">
            <!-- <el-input v-model="editedUser.rankName"></el-input> -->
            <el-select v-model="editedUser.rankName">
                <el-option v-for="(item, index) in ranksNamesArray" :value="item" :label="item"></el-option>
            </el-select>
        </el-form-item>
        <el-form-item label="Пароль" prop="password">
          <el-input v-model="editedUser.password" :type="showEditPassword ? 'text' : 'password'" :disabled="loadingEditPassword" autocomplete="new-password" :placeholder="loadingEditPassword ? 'Загрузка пароля…' : 'Введите новый пароль'">
            <template #suffix>
              <el-button text class="password-action" :disabled="loadingEditPassword" :aria-label="showEditPassword ? 'Скрыть пароль' : 'Показать пароль'" @click="showEditPassword = !showEditPassword"><el-icon><View v-if="!showEditPassword" /><Hide v-else /></el-icon></el-button>
            </template>
          </el-input>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button class="cancel-button" @click="isShowModalEditUser = false">Отмена</el-button>
          <el-button class="brand-button" :disabled="loadingEditPassword" @click="saveUser">Сохранить</el-button>
        </div>
      </template>
    </el-dialog>


</template>

<style>

.avatar-preview {
  margin-top: 20px;
  margin-bottom: 20px;
}

.avatar-preview img {
  width: 100px;
  height: 100px;
  object-fit: cover;
  border-radius: 50%;
}

.user-avatar {
    width: 40px;
    height: 40px;
    object-fit: cover;
    border-radius: 50%;

}

.user-icon {
    width: 40px !important;
    height: 40px !important;
}

.icon-self {
    width: 20px !important;
    height: 20px !important;
}

.login-email {
    margin-left: 10px;
}

.login-container {
    display: flex;
    align-items: center;
    gap: 12px;
}

.staff-info { display:flex; flex-direction:column; gap:3px; min-width:0; }
.staff-info strong { font-weight:600; }
.staff-info span { color:var(--el-text-color-secondary); font-size:12px; }
.user-filters { display:flex; gap:12px; margin-bottom:16px; }
.user-search { max-width:360px; }
.rank-filter { width:180px; }
.users-count { align-self:center; color:var(--el-text-color-secondary); font-size:13px; white-space:nowrap; }
.user-actions { display:flex; justify-content:center; gap:8px; }
.user-actions .el-button { margin:0; }
.delete-user-button { color:var(--el-text-color-regular); border-color:var(--el-border-color); background:transparent; }
.delete-user-button:hover { color:#fff; border-color:var(--el-color-danger); background:var(--el-color-danger); }
.el-table { max-width:1100px; }
.users-table { width:max-content; max-width:100%; }
.brand-button { color:var(--el-bg-color) !important; border-color:var(--el-text-color-primary) !important; background:var(--el-text-color-primary) !important; }
.brand-button { gap:6px; }
.admin-tag { border-color:transparent !important; color:var(--el-color-danger) !important; background:var(--el-color-danger-light-9) !important; }
.brand-button:hover, .brand-button:focus { color:var(--el-bg-color) !important; border-color:var(--el-text-color-regular) !important; background:var(--el-text-color-regular) !important; }
.create-user-form .el-form-item { margin-bottom:18px; }
.edit-user-form .el-form-item { margin-bottom:18px; }
.edit-user-form .el-select { width:100%; }
.create-user-form .el-select { width:100%; }
.form-row { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
.dialog-footer { display:flex; justify-content:flex-end; gap:10px; padding-top:16px; border-top:1px solid var(--el-border-color-lighter); }
.cancel-button { color:var(--el-text-color-regular); border-color:var(--el-border-color); background:transparent; }
.password-action { padding:0 4px; color:var(--el-text-color-secondary); }
@media (max-width:520px) { .form-row { grid-template-columns:1fr; gap:0; } }

.password-mask {
  color: var(--el-text-color-secondary);
  font-size: 16px;
  letter-spacing: 0.08em;
}

.user-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.user-actions .el-button {
  margin-left: 0;
}

</style>

<script>

    import { ElMessage } from 'element-plus';
    import { Edit, Delete, Plus, View, Hide, Refresh } from '@element-plus/icons-vue'

    export default {
        data() {
            return {
                usersArray: [],
                searchQuery: '',
                rankFilter: '',
                ranksNamesArray: ['holdorub', 'leadorub', 'admin'],
                editedUser: null,
                originalEditPassword: '',
                loadingEditPassword: false,
                isShowModalEditUser: false,
                visibleModalCreateUser: false,
                showCreatePassword: false,
                showEditPassword: false,
                visibleDeleteConfirmation: false,
                userToDelete: null,
                newCreatedUser: {
                    email: "",
                    name: "",
                    password: "",
                    skorozvonId: 0,
                    rankName: "leadorub"
                },
            }
        },
        components: {
            Edit,
            Delete,
            Plus,
            View,
            Hide,
            Refresh
        },
        computed: {
            filteredUsers() {
                const query = this.searchQuery.trim().toLowerCase()
                return this.usersArray.filter(user =>
                    (!this.rankFilter || user.rankName === this.rankFilter) &&
                    (!query || `${user.name || ''} ${user.email || ''}`.toLowerCase().includes(query))
                )
            }
        },
        async beforeMount() {
            await this.getUsersList()
        },
        methods: {
            generatePassword() {
                const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*'
                const values = new Uint32Array(16)
                crypto.getRandomValues(values)
                this.newCreatedUser.password = Array.from(values, value => chars[value % chars.length]).join('')
                this.showCreatePassword = true
            },
            avatarStyle(name) {
                const colors = [
                    ['#e7eefb', '#405a8a'], ['#f8e9e4', '#985d4d'], ['#e6f2e8', '#4e7958'],
                    ['#f4eafa', '#76518a'], ['#fbf1d9', '#876b2e']
                ]
                const value = (name || '?').toLowerCase()
                let hash = 0
                for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) | 0
                const [background, color] = colors[Math.abs(hash) % colors.length]
                return { backgroundColor: background, color, fontWeight: 600 }
            },
            async getUsersList() {
                console.log('this:', this);
                console.log('this.$store:', this.$store);

                const response = await this.$store.dispatch('getDataList', {
                    col: 'api/users/getList',
                });

                this.usersArray = response.data;
            },
            async createNewUser() {
                try {
                    const response = await this.$store.dispatch('createDataList', {
                        col: 'api/users/create',
                        data: {
                            userObject: this.newCreatedUser
                        }
                    });

                    this.newCreatedUser = {
                        email: "",
                        name: "",
                        password: "",
                        skorozvonId: 0,
                        rankName: "leadorub"
                    },

                    ElMessage({
                        message: 'Пользователь успешно создан',
                        type: 'success',
                    });

                } catch (e) {
                    console.log(e.message)
                    ElMessage({
                        message: `ошибка при создание юзера ${e.message}`,
                        type: 'error',
                    });
                }
            },  
            confirmDeleteUser(user) {
                this.userToDelete = user
                this.visibleDeleteConfirmation = true
            },
            async deleteUser() {
                try {
                    if (!this.userToDelete) return
                    const response = await this.$store.dispatch('createDataList', {
                        col: 'api/users/delete',
                        data: {
                            id: this.userToDelete._id
                        }
                    })
                    ElMessage({
                        message: 'Пользователь успешно удален',
                        type: 'success',
                    });
                    this.visibleDeleteConfirmation = false
                    this.userToDelete = null
                    await this.getUsersList()
                } catch (e) {
                    console.log(e.message)
                    ElMessage({ message: `Ошибка удаления пользователя: ${e.message}`, type: 'error' })
                }
            },
            async editUser(userObject) {
                this.editedUser = { ...userObject, password: '' }
                const draft = this.editedUser
                this.originalEditPassword = ''
                this.showEditPassword = false
                this.loadingEditPassword = true
                this.isShowModalEditUser = true

                try {
                    const { password } = await this.$store.dispatch('getDataList', {
                        col: `api/users/${userObject._id}/password`
                    })
                    if (this.editedUser !== draft || !this.isShowModalEditUser) return
                    this.originalEditPassword = password
                    draft.password = password
                } catch {
                    if (this.editedUser === draft && this.isShowModalEditUser) {
                        ElMessage.error('Не удалось загрузить текущий пароль')
                    }
                } finally {
                    if (this.editedUser === draft) this.loadingEditPassword = false
                }
            },
            clearEditUser() {
                this.editedUser = null
                this.originalEditPassword = ''
                this.showEditPassword = false
                this.loadingEditPassword = false
            },
            getInitials(name) {
                return (name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
            },
            getTypeByRankName(userRankName) {
                if (userRankName === 'admin') {
                    return 'danger'
                } else if (userRankName === 'leadorub') {
                    return 'info'
                } else if (userRankName === 'holdorub') {
                    return 'success'
                }
            },
            async saveUser() {
                if (!this.editedUser || this.loadingEditPassword) return
                const { password, ...editUser } = this.editedUser
                if (password && password !== this.originalEditPassword) editUser.password = password
                await this.$store.dispatch('createDataList', {
                    col: 'api/users/edit',
                    data: {
                        editUser
                    }
                })
                this.isShowModalEditUser = false

                ElMessage({
                    message: 'Пользователь успешно обновлен',
                    type: 'success',
                });
            }
        }
    }

</script>
