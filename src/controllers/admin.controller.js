
    const jwt = require('jsonwebtoken');
    const env = require('../config/env');
    const AdminService = require('../services/admin.service');
    const AppError = require('../utils/appError');

    const BCRYPT_ROUNDS = 12;

    const passwordRegex =
        /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

    const passwordErrorMessage =
        'رمز عبور باید حداقل ۸ کاراکتر و شامل حروف انگلیسی، عدد و علامت باشد.';

    const signToken = (id) => {
        return jwt.sign(
            { id },
            env.JWT_SECRET,
            { expiresIn: env.JWT_EXPIRES_IN }
        );
    };

    const getCookieOptions = () => {
        const hours = Number(env.JWT_COOKIE_EXPIRES_IN || 1);

        return {
            maxAge: hours * 60 * 60 * 1000,
            httpOnly: true,
            secure: env.NODE_ENV === 'production',
            sameSite: 'strict',
        };
    };

    const getClearCookieOptions = () => {
        const { maxAge, ...options } = getCookieOptions();
        return options;
    };

    class AdminController {

        // -------------------------
        // LOGIN
        // -------------------------

        static async login(req, res, next) {
            try {
                const { username, password } = req.body || {};

                if (
                    typeof username !== 'string' ||
                    typeof password !== 'string' ||
                    !username.trim() ||
                    !password
                ) {
                    return next(
                        new AppError('نام کاربری و رمز عبور الزامی هستند.', 400)
                    );
                }

                const admin = await AdminService.findByUsername(
                    username.trim()
                );

                const isValid = await AdminService.verifyPassword(
                    password,
                    admin?.password
                );

                if (!admin || !isValid) {
                    return next(
                        new AppError('نام کاربری یا رمز عبور اشتباه است.', 401)
                    );
                }

                res.cookie(
                    'jwt',
                    signToken(admin.id),
                    getCookieOptions()
                );

                return res.status(200).json({
                    status: 'success',
                    message: 'با موفقیت وارد شدید.',
                    data: {
                        admin: {
                            id: admin.id,
                            username: admin.username,
                            mobile: admin.mobile,
                        },
                    },
                });

            } catch (error) {
                next(error);
            }
        }

        // -------------------------
        // GET CURRENT ADMIN
        // -------------------------

        static async getMe(req, res, next) {
            try {
                return res.status(200).json({
                    status: 'success',
                    data: {
                        admin: req.admin,
                    },
                });
            } catch (error) {
                next(error);
            }
        }

        // -------------------------
        // CHANGE PASSWORD
        // -------------------------

        static async changePassword(req, res, next) {
            try {
                const { currentPassword, newPassword } = req.body || {};

                if (
                    typeof currentPassword !== 'string' ||
                    typeof newPassword !== 'string' ||
                    !currentPassword ||
                    !newPassword
                ) {
                    return next(
                        new AppError(
                            'رمز عبور فعلی و رمز عبور جدید الزامی هستند.',
                            400
                        )
                    );
                }

                if (!passwordRegex.test(newPassword)) {
                    return next(
                        new AppError(passwordErrorMessage, 400)
                    );
                }

                if (currentPassword === newPassword) {
                    return next(
                        new AppError(
                            'رمز عبور جدید باید با رمز فعلی متفاوت باشد.',
                            400
                        )
                    );
                }

                const currentHash =
                    await AdminService.findPasswordHashById(req.admin.id);

                if (!currentHash) {
                    return next(
                        new AppError('حساب ادمین یافت نشد.', 404)
                    );
                }

                const isValid = await AdminService.verifyPassword(
                    currentPassword,
                    currentHash
                );

                if (!isValid) {
                    return next(
                        new AppError('رمز عبور فعلی اشتباه است.', 401)
                    );
                }

                await AdminService.updatePassword(
                    req.admin.id,
                    newPassword
                );

                // باطل کردن توکن قبلی
                await AdminService.updateLastLogout(req.admin.id);

                // صدور توکن جدید برای ادامه نشست
                res.cookie(
                    'jwt',
                    signToken(req.admin.id),
                    getCookieOptions()
                );

                return res.status(200).json({
                    status: 'success',
                    message: 'رمز عبور با موفقیت تغییر کرد.',
                });

            } catch (error) {
                next(error);
            }
        }

        // -------------------------
        // LOGOUT
        // -------------------------

        static async logout(req, res, next) {
            try {
                await AdminService.updateLastLogout(req.admin.id);

                res.clearCookie(
                    'jwt',
                    getClearCookieOptions()
                );

                return res.status(200).json({
                    status: 'success',
                    message: 'با موفقیت خارج شدید.',
                });

            } catch (error) {
                next(error);
            }
        }
    }

    module.exports = AdminController;
