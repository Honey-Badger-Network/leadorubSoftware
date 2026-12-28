<template>
    <div v-if="userData">
        <PageHeader
            eyebrow="Профиль сотрудника"
            :title="userData.name || title"
            :description="`${userData.email} · Роль: ${userData.rankName}`"
        />
    </div>

    <!-- <ModalCreateTransferVue v-if="userData" :userName="userName"></ModalCreateTransferVue> -->

    <Statistics v-if="userData" :userName="userData.name"></Statistics>

</template>

<script>

    import Statistics from '@/components/Statistics.vue';
    import ModalCreateTransferVue from '@/components/ModalCreateTransfer.vue';

    export default {
        data() {
            return {
                title: "Личный кабинет",
                userData: null,
                userName: null,
            }
        },
        components: {
            Statistics,
            ModalCreateTransferVue
        },
        mounted() {
            const user = this.$store.getters.getUserObject

            if (user) {
                this.userData = user
                this.userName = this.userData.name
                console.log(this.userData);
            }
        }
    }

</script>
